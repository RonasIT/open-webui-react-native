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
import { TipPurchaseAttempt } from '../types';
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
  const activeAttemptRef = useRef<TipPurchaseAttempt | null>(null);

  const completeAttempt = (attempt: TipPurchaseAttempt, status: TipPurchaseStatus | null): void => {
    if (activeAttemptRef.current !== attempt) {
      return;
    }

    activeAttemptRef.current = null;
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

      if (status.status === 'entitled' && status.finishError) {
        Sentry.captureException(new Error('Failed to finish a paid tip'));
      }

      if (status.status === 'failed') {
        Sentry.captureException(new Error('Failed to process a tip'));
      }

      const attempt = activeAttemptRef.current;

      if (!attempt) {
        return;
      }

      const result = resolveTipPurchaseResult(attempt, { purchase, status });

      if (result) {
        completeAttempt(attempt, result);
      }
    },
    onPurchaseError: (error) => {
      const attempt = activeAttemptRef.current;

      if (!attempt || error.code === ErrorCode.PurchaseInProgress) {
        return;
      }

      if (error.productId && error.productId !== attempt.productId) {
        return;
      }

      completeAttempt(attempt, getErrorStatus(error));
    },
  });

  usePurchaseRecovery(purchaseFlow, isConnected, reconnect);

  const purchaseTip = async (productId: string): Promise<void> => {
    if (!purchaseFlow || activeAttemptRef.current || !tipProductIds.includes(productId)) {
      return;
    }

    const attempt: TipPurchaseAttempt = { productId, startedAt: Date.now() };
    activeAttemptRef.current = attempt;
    setPurchasingProductId(productId);

    try {
      await requestPurchase({
        request: { apple: { sku: productId }, google: { skus: [productId] } },
        type: 'in-app',
      });
    } catch (error) {
      completeAttempt(attempt, getErrorStatus(error));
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
