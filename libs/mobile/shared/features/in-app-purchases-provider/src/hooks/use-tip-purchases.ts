import { randomUUID } from 'expo-crypto';
import { createPurchaseFlow, ErrorCode, isUserCancelledError, Purchase, PurchaseFlow, useIAP } from 'expo-iap';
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
  startedAt: number;
  isDismissed: boolean;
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

  const { connected, reconnect, requestPurchase } = useIAP({
    purchaseFlow,
    onPurchaseFlowOutcome: ({ purchase, status }) => {
      const result = getTipPurchaseStatus(status);
      const request = requestRef.current;
      const key =
        purchase.store === 'google'
          ? purchase.purchaseToken
          : 'appAccountToken' in purchase && purchase.appAccountToken?.toLowerCase();

      if (!key) {
        return;
      }

      if (result !== TipPurchaseStatus.PENDING && pendingKeysRef.current.delete(key)) {
        if (!request) {
          onResult(result);
        }

        return;
      }

      // NOTE: Play can redeliver a consumed tip. The SDK skips consumption but publishes its outcome again.
      if (purchase.store === 'google') {
        if (seenPlayTokensRef.current.has(key)) {
          return;
        }

        seenPlayTokensRef.current.add(key);
      }

      if (request?.productId !== purchase.productId) {
        return;
      }

      // NOTE: Recovery can find an older tip of the same amount before Play returns the new token.
      const matches = request.key ? request.key === key : purchase.transactionDate >= request.startedAt;

      if (matches) {
        completeRequest(result, key);
      }
    },
  });

  usePurchaseRecovery(purchaseFlow, connected, reconnect);

  const purchaseTip = async (productId: string): Promise<void> => {
    if (!purchaseFlow || requestRef.current || !tipProductIds.includes(productId)) {
      return;
    }

    const request: TipRequest = {
      productId,
      startedAt: Date.now(),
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

      if (requestRef.current !== request || !Array.isArray(reply)) {
        return;
      }

      // NOTE: Play can resolve ITEM_ALREADY_OWNED with a replay. Only flow events report payment.
      const purchase = reply.find((item) => item.productId === productId);

      if (!purchase?.purchaseToken) {
        return;
      }

      if (purchase.transactionDate < request.startedAt || seenPlayTokensRef.current.has(purchase.purchaseToken)) {
        completeRequest(null);
      } else {
        request.key = purchase.purchaseToken;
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
    });
    setPurchaseFlow(flow);

    return (): void => flow.dispose();
  }, []);

  return { purchasingProductId, reconnect, purchaseTip, resetPurchaseFeedback };
}
