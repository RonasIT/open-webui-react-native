import * as Sentry from '@sentry/react-native';
import { onlineManager } from '@tanstack/react-query';
import {
  createPurchaseFlow,
  ErrorCode,
  fetchProducts as fetchStoreProducts,
  isUserCancelledError,
  Product,
  Purchase,
  PurchaseConfirmation,
  PurchaseFlow,
  PurchaseFlowOutcome,
  PurchaseFlowStatus,
  useIAP,
} from 'expo-iap';
import { PropsWithChildren, ReactElement, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { appStorageService } from '@open-webui-react-native/shared/data-access/storage';
import { ToastService } from '@open-webui-react-native/shared/utils/toast-service';
import { configuredTipProducts } from './config';
import { InAppPurchasesContext } from './context';

export function InAppPurchasesProvider({ children }: PropsWithChildren): ReactElement {
  // NOTE: Native callbacks can precede React's next render; the lock prevents double dispatch and duplicate errors.
  const isPurchaseActiveRef = useRef(false);
  const [purchasingTipId, setPurchasingTipId] = useState<string | null>(null);
  const [purchaseFlow, setPurchaseFlow] = useState<PurchaseFlow<Purchase>>();
  const [products, setProducts] = useState<Array<Product>>([]);

  const handlePurchaseOutcome = ({ purchase, status }: PurchaseFlowOutcome<Purchase>): void => {
    if (!configuredTipProducts.some(({ id }) => id === purchase.productId)) {
      return;
    }

    if (status.status === 'failed') {
      // NOTE: Native purchase errors and receipts must never reach diagnostics.
      Sentry.captureException(new Error('Failed to process a tip'));
    }

    if (status.status === 'entitled' && status.finishError) {
      Sentry.captureException(new Error('Failed to finish a paid tip'));
    }
  };

  const { connected, reconnect, requestPurchase } = useIAP({
    purchaseFlow,
    onPurchaseFlowOutcome: handlePurchaseOutcome,
  });

  const fetchTipProducts = useCallback(async (): Promise<void> => {
    if (!connected && !(await reconnect())) {
      throw new Error('Store connection failed');
    }

    const result = await fetchStoreProducts({ skus: configuredTipProducts.map(({ id }) => id), type: 'in-app' });
    setProducts((result ?? []) as Array<Product>);
  }, [connected, reconnect]);

  const purchaseTip = useCallback(
    async (productId: string): Promise<PurchaseFlowStatus | undefined> => {
      if (!purchaseFlow || isPurchaseActiveRef.current || !configuredTipProducts.some(({ id }) => id === productId)) {
        return;
      }

      isPurchaseActiveRef.current = true;
      setPurchasingTipId(productId);

      try {
        const result = await requestPurchase({
          request: { apple: { sku: productId }, google: { skus: [productId] } },
          type: 'in-app',
        });
        const purchases = Array.isArray(result) ? result : result ? [result] : [];
        const purchase = purchases.find((item) => item.productId === productId);

        return purchase ? await purchaseFlow.processPurchase(purchase) : undefined;
      } catch (error) {
        if (
          !isUserCancelledError(error) &&
          !(typeof error === 'object' && error !== null && 'code' in error && error.code === ErrorCode.PurchaseInProgress)
        ) {
          ToastService.showError();
        }
      } finally {
        isPurchaseActiveRef.current = false;
        setPurchasingTipId(null);
      }
    },
    [purchaseFlow, requestPurchase],
  );

  useEffect(() => {
    const flow = createPurchaseFlow({
      isConsumable: (productId) => configuredTipProducts.some(({ id }) => id === productId),
      confirmWithBackend: async (purchase): Promise<PurchaseConfirmation> => {
        if (!configuredTipProducts.some(({ id }) => id === purchase.productId)) {
          throw new Error('Unknown tip product');
        }

        // NOTE: Tips grant no entitlement; persist their paid mark before the SDK consumes them.
        appStorageService.hasTipped.set(true);

        return { status: 'entitled', alreadyGranted: false };
      },
    });
    setPurchaseFlow(flow);

    return (): void => flow.dispose();
  }, []);

  useEffect(() => {
    const recoverTipPurchases = async (): Promise<void> => {
      if (!purchaseFlow) {
        return;
      }

      try {
        if (!connected && !(await reconnect())) {
          return;
        }
        await purchaseFlow.recoverPurchases();
      } catch {
        Sentry.captureException(new Error('Failed to recover tip purchases'));
      }
    };

    const appStateSubscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void recoverTipPurchases();
      }
    });
    const unsubscribeOnline = onlineManager.subscribe((isOnline) => {
      if (isOnline) {
        void recoverTipPurchases();
      }
    });

    return (): void => {
      appStateSubscription.remove();
      unsubscribeOnline();
    };
  }, [connected, reconnect, purchaseFlow]);

  const tipProducts = useMemo(
    () =>
      configuredTipProducts.flatMap(({ id, kind }) => {
        const product = products.find(({ id: fetchedId }) => fetchedId === id);

        return product?.displayPrice ? [{ id, kind, displayPrice: product.displayPrice }] : [];
      }),
    [products],
  );
  const subscribeToPurchases = useCallback<PurchaseFlow<Purchase>['subscribe']>(
    (listener) => purchaseFlow?.subscribe(listener) ?? ((): void => {}),
    [purchaseFlow],
  );
  const value = useMemo(
    () => ({
      tipProducts,
      fetchTipProducts,
      purchaseTip,
      purchasingTipId,
      subscribeToPurchases,
    }),
    [tipProducts, fetchTipProducts, purchaseTip, purchasingTipId, subscribeToPurchases],
  );

  return <InAppPurchasesContext.Provider value={value}>{children}</InAppPurchasesContext.Provider>;
}
