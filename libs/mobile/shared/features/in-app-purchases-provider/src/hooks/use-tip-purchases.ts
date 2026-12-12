import { randomUUID } from 'expo-crypto';
import { createPurchaseFlow, ErrorCode, isUserCancelledError, Purchase, PurchaseFlow, useIAP } from 'expo-iap';
import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { tipProductIds } from '../config';
import { TipPurchaseStatus } from '../enums';
import { confirmTipPurchase, getPlayPurchaseToken, getTipPurchaseStatus } from '../utils';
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
  appAccountToken?: string;
  isDismissed: boolean;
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

  const completeAttempt = (status: TipPurchaseStatus | null, key = activeAttemptRef.current?.appAccountToken): void => {
    const attempt = activeAttemptRef.current;

    activeAttemptRef.current = null;
    setPurchasingProductId(null);

    if (!status || !attempt || attempt.isDismissed) {
      return;
    }

    if (status === TipPurchaseStatus.PENDING && key) {
      pendingProductsRef.current.set(key, attempt.productId);
    }

    onResult(status);
  };

  const handlePurchaseError = (error: unknown): void => {
    const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;

    if (isUserCancelledError(error) || code === ErrorCode.PurchaseInProgress) {
      completeAttempt(null);

      return;
    }

    completeAttempt(code === ErrorCode.DeferredPayment ? TipPurchaseStatus.PENDING : TipPurchaseStatus.FAILED);
  };

  const {
    connected: isConnected,
    reconnect,
    requestPurchase,
  } = useIAP({
    purchaseFlow,
    onPurchaseFlowOutcome: ({ purchase, status }) => {
      const result = getTipPurchaseStatus(status);
      const isPlayPurchase = purchase.store === 'google';
      const key = isPlayPurchase
        ? getPlayPurchaseToken(purchase)
        : 'appAccountToken' in purchase && purchase.appAccountToken?.toLowerCase();

      if (!key) {
        return;
      }

      const attempt = activeAttemptRef.current;
      // NOTE: Recovery can deliver the current purchase first. A recent tip from before the tap is still a replay.
      const matchesAttempt =
        attempt?.productId === purchase.productId &&
        (isPlayPurchase
          ? !seenPlayTokensRef.current.has(key) && purchase.transactionDate >= attempt.startedAt
          : attempt.appAccountToken === key);

      if (isPlayPurchase) {
        seenPlayTokensRef.current.add(key);
      }

      if (matchesAttempt) {
        completeAttempt(result, key);
      } else if (result !== TipPurchaseStatus.PENDING && pendingProductsRef.current.get(key) === purchase.productId) {
        pendingProductsRef.current.delete(key);

        if (!attempt) {
          onResult(result);
        }
      }
    },
    onPurchaseError: (error) => {
      const attempt = activeAttemptRef.current;

      // NOTE: Only a rejected request identifies which tap Play refused while another was in progress.
      if (error.code === ErrorCode.PurchaseInProgress || !attempt) {
        return;
      }

      if (!error.productId || error.productId === attempt.productId) {
        handlePurchaseError(error);
      }
    },
  });

  usePurchaseRecovery(purchaseFlow, isConnected, reconnect);

  const purchaseTip = async (productId: string): Promise<void> => {
    if (!purchaseFlow || activeAttemptRef.current || !tipProductIds.includes(productId)) {
      return;
    }

    const attempt: TipAttempt = {
      productId,
      startedAt: Date.now(),
      appAccountToken: Platform.OS === 'ios' ? randomUUID().toLowerCase() : undefined,
      isDismissed: false,
    };
    activeAttemptRef.current = attempt;
    setPurchasingProductId(productId);

    try {
      const purchases = await requestPurchase({
        request: { apple: { sku: productId, appAccountToken: attempt.appAccountToken }, google: { skus: [productId] } },
        type: 'in-app',
      });

      if (activeAttemptRef.current !== attempt) {
        return;
      }

      const purchase = Array.isArray(purchases) ? purchases.find((item) => item.productId === productId) : purchases;

      // NOTE: The native reply can beat the listener. The flow shares concurrent work for the same transaction.
      if (purchase && (purchase.store !== 'google' || !seenPlayTokensRef.current.has(getPlayPurchaseToken(purchase)))) {
        await purchaseFlow.processPurchase(purchase);
      }

      // NOTE: Play can resolve with an already-owned tip. Its replay must unlock this request without thanking twice.
      if (activeAttemptRef.current === attempt) {
        completeAttempt(null);
      }
    } catch (error) {
      if (activeAttemptRef.current === attempt) {
        handlePurchaseError(error);
      }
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
