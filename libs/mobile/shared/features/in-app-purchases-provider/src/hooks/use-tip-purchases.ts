import { randomUUID } from 'expo-crypto';
import { createPurchaseFlow, ErrorCode, isUserCancelledError, Purchase, PurchaseFlow, useIAP } from 'expo-iap';
import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { purchaseClockSkewMs, tipProductIds } from '../config';
import { TipPurchaseStatus } from '../enums';
import { confirmTipPurchase, getTipPurchaseKey, getTipPurchaseStatus } from '../utils';
import { usePurchaseRecovery } from './use-purchase-recovery';

interface TipPurchases {
  purchasingProductId: string | null;
  isConnected: boolean;
  reconnect: () => Promise<boolean>;
  purchaseTip: (productId: string) => Promise<void>;
  resetPurchaseFeedback: () => void;
}

interface TipAttempt {
  productId: string;
  startedAt: number;
  key?: string;
  isDismissed: boolean;
  isPending: boolean;
}

export function useTipPurchases(onResult: (status: TipPurchaseStatus) => void): TipPurchases {
  const [purchaseFlow, setPurchaseFlow] = useState<PurchaseFlow<Purchase>>();
  const [purchasingProductId, setPurchasingProductId] = useState<string | null>(null);
  const activeAttemptRef = useRef<TipAttempt | null>(null);
  const pendingProductsRef = useRef(new Map<string, string>());
  const seenPlayTokensRef = useRef(new Set<string>());

  const resetPurchaseFeedback = (): void => {
    pendingProductsRef.current.clear();

    if (activeAttemptRef.current) {
      activeAttemptRef.current.isDismissed = true;
    }
  };

  const completeAttempt = (status: TipPurchaseStatus | null): void => {
    const attempt = activeAttemptRef.current;

    activeAttemptRef.current = null;
    setPurchasingProductId(null);

    if (!status || !attempt) {
      return;
    }

    attempt.isPending = status === TipPurchaseStatus.PENDING;

    if (attempt.isDismissed) {
      return;
    }

    if (attempt.isPending && attempt.key) {
      pendingProductsRef.current.set(attempt.key, attempt.productId);
    }

    onResult(status);
  };

  const {
    connected: isConnected,
    reconnect,
    requestPurchase,
  } = useIAP({
    purchaseFlow,
    onPurchaseFlowOutcome: ({ purchase, status }) => {
      const result = getTipPurchaseStatus(status);
      const key = getTipPurchaseKey(purchase);

      if (!key) {
        return;
      }

      const attempt = activeAttemptRef.current;
      const isSameProduct = attempt?.productId === purchase.productId;

      if (Platform.OS === 'android') {
        const isNewToken = !seenPlayTokensRef.current.has(key);

        seenPlayTokensRef.current.add(key);

        // NOTE: Recovery can deliver the current purchase before the listener or the native reply.
        if (isSameProduct && !attempt.key && isNewToken && purchase.transactionDate >= attempt.startedAt) {
          attempt.key = key;
        }
      }

      if (isSameProduct && attempt.key === key) {
        completeAttempt(result);
      } else if (result !== TipPurchaseStatus.PENDING && pendingProductsRef.current.get(key) === purchase.productId) {
        pendingProductsRef.current.delete(key);

        if (!attempt) {
          onResult(result);
        }
      }
    },
  });

  usePurchaseRecovery(purchaseFlow, isConnected, reconnect);

  const purchaseTip = async (productId: string): Promise<void> => {
    if (!purchaseFlow || activeAttemptRef.current || !tipProductIds.includes(productId)) {
      return;
    }

    const previousTokens = new Set(seenPlayTokensRef.current);
    const attempt: TipAttempt = {
      productId,
      startedAt: Date.now(),
      key: Platform.OS === 'ios' ? randomUUID().toLowerCase() : undefined,
      isDismissed: false,
      isPending: false,
    };
    activeAttemptRef.current = attempt;
    setPurchasingProductId(productId);

    try {
      const purchases = await requestPurchase({
        request: { apple: { sku: productId, appAccountToken: attempt.key }, google: { skus: [productId] } },
        type: 'in-app',
      });

      const purchase = Array.isArray(purchases) ? purchases.find((item) => item.productId === productId) : purchases;

      const isPendingConfirmation = attempt.isPending && purchase?.purchaseState === 'purchased';

      if (activeAttemptRef.current !== attempt && !isPendingConfirmation) {
        return;
      }

      if (purchase) {
        const key = getTipPurchaseKey(purchase);
        const isRecent = purchase.transactionDate >= attempt.startedAt - purchaseClockSkewMs;

        if (Platform.OS === 'android' && key && !previousTokens.has(key) && isRecent) {
          attempt.key = key;
        }

        // NOTE: The native reply can beat the listener. The flow shares concurrent work for the same transaction.
        await purchaseFlow.processPurchase(purchase);
      }

      // NOTE: Play can resolve with an already-owned tip. Its replay must unlock this request without thanking twice.
      if (activeAttemptRef.current === attempt) {
        completeAttempt(null);
      }
    } catch (error) {
      // NOTE: The bridge also broadcasts errors. Only this rejection identifies the request that failed.
      if (activeAttemptRef.current !== attempt) {
        return;
      }

      const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;

      if (isUserCancelledError(error) || code === ErrorCode.PurchaseInProgress) {
        completeAttempt(null);

        return;
      }

      completeAttempt(code === ErrorCode.DeferredPayment ? TipPurchaseStatus.PENDING : TipPurchaseStatus.FAILED);
    }
  };

  useEffect(() => {
    const flow = createPurchaseFlow({
      isConsumable: (productId) => tipProductIds.includes(productId),
      confirmWithBackend: confirmTipPurchase,
    });
    setPurchaseFlow(flow);

    return (): void => flow.dispose();
  }, []);

  return { purchasingProductId, isConnected, reconnect, purchaseTip, resetPurchaseFeedback };
}
