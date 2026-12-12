import * as Sentry from '@sentry/react-native';
import {
  createPurchaseFlow,
  ErrorCode,
  isUserCancelledError,
  Purchase,
  PurchaseFlow,
  useIAP,
} from 'expo-iap';
import { useEffect, useRef, useState } from 'react';
import { appStorageService } from '@open-webui-react-native/shared/data-access/storage';
import { tipProductIds } from '../config';
import { TipPurchaseStatus } from '../enums';
import { createConfirmTipPurchase, resolveTipPurchaseResult } from '../utils';
import { usePurchaseRecovery } from './use-purchase-recovery';

interface TipPurchases {
  purchasingProductId: string | null;
  isConnected: boolean;
  reconnect: () => Promise<boolean>;
  purchaseTip: (productId: string) => Promise<void>;
}

export function useTipPurchases(onResult: (status: TipPurchaseStatus) => void): TipPurchases {
  const [purchaseFlow, setPurchaseFlow] = useState<PurchaseFlow<Purchase>>();
  const [purchasingProductId, setPurchasingProductId] = useState<string | null>(null);
  const activeProductIdRef = useRef<string | null>(null);
  const processedPurchaseIdsRef = useRef(new Set<string>());

  const completePurchase = (productId: string, status: TipPurchaseStatus | null): void => {
    if (activeProductIdRef.current !== productId) {
      return;
    }

    activeProductIdRef.current = null;
    setPurchasingProductId(null);

    if (status) {
      onResult(status);
    }
  };

  const getErrorStatus = (error: unknown): TipPurchaseStatus | null => {
    if (isUserCancelledError(error)) {
      return null;
    }

    const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;

    return code === ErrorCode.DeferredPayment ? TipPurchaseStatus.PENDING : TipPurchaseStatus.FAILED;
  };

  const { connected: isConnected, reconnect, requestPurchase } = useIAP({
    purchaseFlow,
    onPurchaseFlowOutcome: ({ purchase, status }) => {
      if (!tipProductIds.includes(purchase.productId)) {
        return;
      }

      if (status.status === 'entitled') {
        if (processedPurchaseIdsRef.current.has(purchase.id)) {
          return;
        }

        processedPurchaseIdsRef.current.add(purchase.id);

        if (status.finishError) {
          Sentry.captureException(new Error('Failed to finish a paid tip'));
        }
      }

      if (status.status === 'failed') {
        Sentry.captureException(new Error('Failed to process a tip'));
      }

      const activeProductId = activeProductIdRef.current;

      if (!activeProductId) {
        return;
      }

      const result = resolveTipPurchaseResult(activeProductId, { purchase, status });

      if (result) {
        completePurchase(activeProductId, result);
      }
    },
    onPurchaseError: (error) => {
      const activeProductId = activeProductIdRef.current;

      if (!activeProductId || error.code === ErrorCode.PurchaseInProgress) {
        return;
      }

      if (error.productId && error.productId !== activeProductId) {
        return;
      }

      completePurchase(activeProductId, getErrorStatus(error));
    },
  });

  usePurchaseRecovery(purchaseFlow, isConnected, reconnect);

  const purchaseTip = async (productId: string): Promise<void> => {
    if (!purchaseFlow || activeProductIdRef.current || !tipProductIds.includes(productId)) {
      return;
    }

    activeProductIdRef.current = productId;
    setPurchasingProductId(productId);

    try {
      await requestPurchase({
        request: { apple: { sku: productId }, google: { skus: [productId] } },
        type: 'in-app',
      });
    } catch (error) {
      completePurchase(productId, getErrorStatus(error));
    }
  };

  useEffect(() => {
    const flow = createPurchaseFlow({
      isConsumable: (productId) => tipProductIds.includes(productId),
      confirmWithBackend: createConfirmTipPurchase(tipProductIds, () =>
        appStorageService.hasTipped.set(true),
      ),
    });
    setPurchaseFlow(flow);

    return (): void => flow.dispose();
  }, []);

  return { purchasingProductId, isConnected, reconnect, purchaseTip };
}
