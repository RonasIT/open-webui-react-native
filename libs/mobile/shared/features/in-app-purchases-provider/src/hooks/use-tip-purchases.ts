import { randomUUID } from 'expo-crypto';
import {
  createPurchaseFlow,
  ErrorCode,
  getAvailablePurchases,
  isUserCancelledError,
  Purchase,
  PurchaseFlow,
  purchaseUpdatedListener,
  useIAP,
} from 'expo-iap';
import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { purchaseClockSkewMs, tipProductIds } from '../config';
import { TipPurchaseStatus } from '../enums';
import { confirmTipPurchase, getPlayPurchaseToken, getTipPurchaseStatus } from '../utils';
import { usePurchaseRecovery } from './use-purchase-recovery';

interface TipPurchases {
  purchasingProductId: string | null;
  isConnected: boolean;
  reconnect: () => Promise<boolean>;
  purchaseTip: (productId: string) => Promise<void>;
}

interface TipAttempt {
  productId: string;
  startedAt: number;
  key?: string;
}

export function useTipPurchases(onResult: (status: TipPurchaseStatus) => void): TipPurchases {
  const [purchaseFlow, setPurchaseFlow] = useState<PurchaseFlow<Purchase>>();
  const [purchasingProductId, setPurchasingProductId] = useState<string | null>(null);
  const activeAttemptRef = useRef<TipAttempt | null>(null);
  const pendingProductsRef = useRef(new Map<string, string>());

  const completeAttempt = (status: TipPurchaseStatus | null): void => {
    const attempt = activeAttemptRef.current;

    if (status === TipPurchaseStatus.PENDING && attempt?.key) {
      pendingProductsRef.current.set(attempt.key, attempt.productId);
    }

    activeAttemptRef.current = null;
    setPurchasingProductId(null);

    if (status) {
      onResult(status);
    }
  };

  const handlePurchaseError = (error: unknown): void => {
    const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;

    if (code === ErrorCode.PurchaseInProgress) {
      return;
    }

    if (isUserCancelledError(error)) {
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
      const key =
        purchase.store === 'google'
          ? getPlayPurchaseToken(purchase)
          : 'appAccountToken' in purchase && purchase.appAccountToken?.toLowerCase();

      if (!key) {
        return;
      }

      const attempt = activeAttemptRef.current;

      if (attempt?.key === key && attempt.productId === purchase.productId) {
        completeAttempt(result);
      } else if (result !== TipPurchaseStatus.PENDING && pendingProductsRef.current.get(key) === purchase.productId) {
        pendingProductsRef.current.delete(key);

        if (!attempt) {
          onResult(result);
        }
      }
    },
    onPurchaseError: (error) => {
      const attempt = activeAttemptRef.current;

      if (attempt && (!error.productId || error.productId === attempt.productId)) {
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
      key: Platform.OS === 'ios' ? randomUUID().toLowerCase() : undefined,
    };
    activeAttemptRef.current = attempt;
    setPurchasingProductId(productId);

    try {
      await requestPurchase({
        request: { apple: { sku: productId, appAccountToken: attempt.key }, google: { skus: [productId] } },
        type: 'in-app',
      });
    } catch (error) {
      if (activeAttemptRef.current === attempt) {
        handlePurchaseError(error);
      }
    }
  };

  useEffect(() => {
    const seenTokens = new Set<string>();

    const flow = createPurchaseFlow({
      isConsumable: (productId) => tipProductIds.includes(productId),
      confirmWithBackend: confirmTipPurchase,
      // NOTE: Play can replay a token before finishing it. Recovery and live updates publish identical outcomes.
      ...(Platform.OS === 'android' && {
        getAvailablePurchases: async () => {
          const purchases = await getAvailablePurchases();
          purchases.forEach((purchase) => seenTokens.add(getPlayPurchaseToken(purchase)));

          return purchases;
        },
        listenForPurchases: (deliver) =>
          purchaseUpdatedListener((purchase) => {
            const attempt = activeAttemptRef.current;
            const token = getPlayPurchaseToken(purchase);

            if (
              attempt?.productId === purchase.productId &&
              !attempt.key &&
              !seenTokens.has(token) &&
              purchase.transactionDate >= attempt.startedAt - purchaseClockSkewMs
            ) {
              attempt.key = token;
            }

            seenTokens.add(token);
            deliver(purchase);
          }),
      }),
    });
    setPurchaseFlow(flow);

    return (): void => flow.dispose();
  }, []);

  return { purchasingProductId, isConnected, reconnect, purchaseTip };
}
