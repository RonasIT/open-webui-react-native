import { randomUUID } from 'expo-crypto';
import {
  createPurchaseFlow,
  ErrorCode,
  isUserCancelledError,
  Purchase,
  PurchaseFlow,
  purchaseUpdatedListener,
  useIAP,
} from 'expo-iap';
import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { tipProductIds } from '../config';
import { TipPurchaseStatus } from '../enums';
import { confirmTipPurchase, getTipPurchaseStatus } from '../utils';
import { usePurchaseRecovery } from './use-purchase-recovery';

interface TipPurchases {
  purchasingProductId: string | null;
  reconnect: () => Promise<boolean>;
  purchaseTip: (productId: string) => Promise<void>;
  resetPurchaseFeedback: () => void;
}

interface TipRequest {
  productId: string;
  key?: string;
  isDismissed: boolean;
}

function getTipPurchaseKey(purchase: Purchase): string | undefined {
  if (purchase.store === 'google') {
    return purchase.purchaseToken ?? undefined;
  }

  return 'appAccountToken' in purchase ? purchase.appAccountToken?.toLowerCase() : undefined;
}

export function useTipPurchases(onResult: (status: TipPurchaseStatus) => void): TipPurchases {
  const [purchaseFlow, setPurchaseFlow] = useState<PurchaseFlow<Purchase>>();
  const [purchasingProductId, setPurchasingProductId] = useState<string | null>(null);
  const requestRef = useRef<TipRequest | null>(null);
  const pendingKeysRef = useRef(new Set<string>());
  const seenPlayTokensRef = useRef(new Set<string>());

  const resetPurchaseFeedback = (): void => {
    pendingKeysRef.current.clear();

    if (requestRef.current) {
      requestRef.current.isDismissed = true;
    }
  };

  const completeRequest = (status: TipPurchaseStatus | null, key?: string): void => {
    const request = requestRef.current;

    requestRef.current = null;
    setPurchasingProductId(null);

    if (!request || request.isDismissed || !status) {
      return;
    }

    if (status === TipPurchaseStatus.PENDING && key) {
      pendingKeysRef.current.add(key);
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
      const request = requestRef.current;
      const key = getTipPurchaseKey(purchase);

      if (!key) {
        return;
      }

      if (result !== TipPurchaseStatus.PENDING && pendingKeysRef.current.delete(key)) {
        if (!request) {
          onResult(result);
        }

        return;
      }

      if (purchase.store === 'google' && request?.productId !== purchase.productId) {
        seenPlayTokensRef.current.add(key);
      }

      if (request?.productId === purchase.productId && request.key === key) {
        completeRequest(result, key);
      }
    },
  });

  usePurchaseRecovery(purchaseFlow, isConnected, reconnect);

  const purchaseTip = async (productId: string): Promise<void> => {
    if (!purchaseFlow || requestRef.current || !tipProductIds.includes(productId)) {
      return;
    }

    const request: TipRequest = {
      productId,
      key: Platform.OS === 'ios' ? randomUUID().toLowerCase() : undefined,
      isDismissed: false,
    };
    requestRef.current = request;
    setPurchasingProductId(productId);

    try {
      const reply = await requestPurchase({
        request: { apple: { sku: productId, appAccountToken: request.key }, google: { skus: [productId] } },
        type: 'in-app',
      });

      if (requestRef.current !== request) {
        return;
      }

      // NOTE: The store can answer a new request with an unfinished purchase it already owns.
      const purchase = Array.isArray(reply) ? reply.find((item) => item.productId === productId) : reply;

      if (!purchase) {
        return;
      }

      const key = getTipPurchaseKey(purchase);

      if (!key || (request.key ? request.key !== key : seenPlayTokensRef.current.has(key))) {
        completeRequest(null);
      } else {
        request.key = key;
      }
    } catch (error) {
      // NOTE: Both bridges also broadcast errors. Only the rejection belongs to this specific request.
      if (requestRef.current !== request) {
        return;
      }

      const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;

      if (isUserCancelledError(error) || code === ErrorCode.PurchaseInProgress) {
        completeRequest(null);

        return;
      }

      completeRequest(
        code === ErrorCode.DeferredPayment ? TipPurchaseStatus.PENDING : TipPurchaseStatus.FAILED,
        request.key,
      );
    }
  };

  useEffect(() => {
    const flow = createPurchaseFlow({
      isConsumable: (productId) => tipProductIds.includes(productId),
      confirmWithBackend: confirmTipPurchase,
      // NOTE: Only a live delivery can identify a new Play request. Recovery can return the same SKU.
      listenForPurchases: (deliver) =>
        purchaseUpdatedListener(
          (purchase) => {
            const request = requestRef.current;
            const key = getTipPurchaseKey(purchase);

            if (purchase.store === 'google' && key && !seenPlayTokensRef.current.has(key)) {
              seenPlayTokensRef.current.add(key);

              if (request?.productId === purchase.productId) {
                request.key ??= key;
              }
            }

            deliver(purchase);
          },
          { dedupeTransactionIOS: false },
        ),
    });
    setPurchaseFlow(flow);

    return (): void => flow.dispose();
  }, []);

  return { purchasingProductId, reconnect, purchaseTip, resetPurchaseFeedback };
}
