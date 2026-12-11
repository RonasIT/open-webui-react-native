import { useObservable, useSelector } from '@legendapp/state/react';
import * as Sentry from '@sentry/react-native';
import {
  createPurchaseFlow,
  ErrorCode,
  fetchProducts,
  isUserCancelledError,
  Purchase,
  PurchaseConfirmation,
  PurchaseFlow,
  PurchaseFlowOutcome,
  useIAP,
} from 'expo-iap';
import { useEffect, useRef, useState } from 'react';
import { appStorageService } from '@open-webui-react-native/shared/data-access/storage';
import { configuredTipProducts, tipProductsCount } from '../config';
import { TipProductsStatus, TipPurchaseStatus } from '../enums';
import { TipProduct } from '../types';
import { usePurchaseRecovery } from './use-purchase-recovery';

interface TipPurchases {
  purchasingProductId: string | null;
  tipProducts: Array<TipProduct>;
  tipProductsStatus: TipProductsStatus;
  loadTipProducts: () => Promise<void>;
  purchaseTip: (productId: string) => Promise<void>;
}

const tipIds = configuredTipProducts.map(({ id }) => id);

export function useTipPurchases(onResult: (status: TipPurchaseStatus) => void): TipPurchases {
  const [purchaseFlow, setPurchaseFlow] = useState<PurchaseFlow<Purchase>>();
  const [tipProducts, setTipProducts] = useState<Array<TipProduct>>([]);
  const [tipProductsStatus, setTipProductsStatus] = useState(TipProductsStatus.IDLE);
  const activeTip$ = useObservable<{ productId: string } | null>(null);
  const purchasingProductId = useSelector(() => activeTip$.get()?.productId ?? null);
  const paidIds = useRef(new Set<string>());

  const completeTip = (status: TipPurchaseStatus | null): void => {
    activeTip$.set(null);

    if (status) {
      onResult(status);
    }
  };

  const handlePurchaseError = (error: unknown): void => {
    const active = activeTip$.peek();
    const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;
    const productId = typeof error === 'object' && error !== null && 'productId' in error ? error.productId : undefined;

    if (!active || code === ErrorCode.PurchaseInProgress || (productId && productId !== active.productId)) {
      return;
    }

    if (isUserCancelledError(error)) {
      completeTip(null);

      return;
    }

    completeTip(code === ErrorCode.DeferredPayment ? TipPurchaseStatus.PENDING : TipPurchaseStatus.FAILED);
  };

  const handlePurchaseOutcome = ({ purchase, status }: PurchaseFlowOutcome<Purchase>): void => {
    if (!tipIds.includes(purchase.productId)) {
      return;
    }

    const active = activeTip$.peek();

    if (status.status === 'entitled') {
      if (status.finishError) {
        Sentry.captureException(new Error('Failed to finish a paid tip'));
      }

      if (paidIds.current.has(purchase.id)) {
        return;
      }

      paidIds.current.add(purchase.id);

      if (!active || active.productId === purchase.productId) {
        completeTip(TipPurchaseStatus.SUCCESS);
      }

      return;
    }

    if (status.status === 'failed') {
      Sentry.captureException(new Error('Failed to process a tip'));
    }

    if (active?.productId === purchase.productId) {
      completeTip(status.status === 'store_pending' ? TipPurchaseStatus.PENDING : TipPurchaseStatus.FAILED);
    }
  };

  const { connected: isConnected, reconnect, requestPurchase } = useIAP({
    purchaseFlow,
    onPurchaseFlowOutcome: handlePurchaseOutcome,
    onPurchaseError: handlePurchaseError,
  });

  usePurchaseRecovery(purchaseFlow, isConnected, reconnect);

  const loadTipProducts = async (): Promise<void> => {
    if (tipProductsStatus === TipProductsStatus.LOADING || tipProducts.length === tipProductsCount) {
      return;
    }

    setTipProductsStatus(TipProductsStatus.LOADING);

    try {
      if (!isConnected && !(await reconnect())) {
        throw new Error('Store connection failed');
      }

      const products = await fetchProducts({ skus: tipIds, type: 'in-app' });
      const tips = configuredTipProducts.flatMap(({ id, kind }) => {
        const product = products?.find((item) => item.id === id);

        return product?.displayPrice ? [{ id, kind, displayPrice: product.displayPrice }] : [];
      });

      setTipProducts(tips);
      setTipProductsStatus(tips.length === tipProductsCount ? TipProductsStatus.READY : TipProductsStatus.ERROR);
    } catch {
      setTipProductsStatus(TipProductsStatus.ERROR);
    }
  };

  const purchaseTip = async (productId: string): Promise<void> => {
    if (!purchaseFlow || activeTip$.peek() || !tipIds.includes(productId)) {
      return;
    }

    const attempt = { productId };
    activeTip$.set(attempt);

    try {
      const outcomes = await purchaseFlow.recoverPurchases();

      if (activeTip$.peek() !== attempt) {
        return;
      }

      const recovered = outcomes.find(({ purchase }) => purchase.productId === productId);

      if (recovered) {
        completeTip(recovered.status.status === 'entitled' ? null : TipPurchaseStatus.FAILED);

        return;
      }
    } catch {
      Sentry.captureException(new Error('Failed to check tip purchases'));

      if (activeTip$.peek() === attempt) {
        completeTip(TipPurchaseStatus.FAILED);
      }

      return;
    }

    try {
      await requestPurchase({
        request: { apple: { sku: productId }, google: { skus: [productId] } },
        type: 'in-app',
      });
    } catch (error) {
      if (activeTip$.peek() === attempt) {
        handlePurchaseError(error);
      }
    }
  };

  useEffect(() => {
    const flow = createPurchaseFlow({
      isConsumable: (productId) => tipIds.includes(productId),
      confirmWithBackend: async (purchase): Promise<PurchaseConfirmation> => {
        if (!tipIds.includes(purchase.productId)) {
          throw new Error('Unknown tip product');
        }

        appStorageService.hasTipped.set(true);

        return { status: 'entitled', alreadyGranted: false };
      },
    });
    setPurchaseFlow(flow);

    return (): void => flow.dispose();
  }, []);

  return { purchasingProductId, tipProducts, tipProductsStatus, loadTipProducts, purchaseTip };
}
