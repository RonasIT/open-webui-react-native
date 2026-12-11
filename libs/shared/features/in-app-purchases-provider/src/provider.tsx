import { i18n } from '@ronas-it/react-native-common-modules/i18n';
import * as Sentry from '@sentry/react-native';
import { onlineManager } from '@tanstack/react-query';
import {
  createPurchaseFlow,
  ErrorCode,
  isUserCancelledError,
  Purchase,
  PurchaseConfirmation,
  PurchaseFlow,
  PurchaseFlowOutcome,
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

  const handlePurchaseError = useCallback((error: unknown): void => {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === ErrorCode.PurchaseInProgress) {
      return;
    }

    if (!isPurchaseActiveRef.current) {
      return;
    }

    isPurchaseActiveRef.current = false;
    setPurchasingTipId(null);

    if (!isUserCancelledError(error)) {
      ToastService.showError();
    }
  }, []);

  const handlePurchaseOutcome = ({ purchase, status }: PurchaseFlowOutcome<Purchase>): void => {
    if (!configuredTipProducts.some(({ id }) => id === purchase.productId)) {
      return;
    }

    const wasActive = isPurchaseActiveRef.current;
    isPurchaseActiveRef.current = false;
    setPurchasingTipId(null);

    if (status.status === 'store_pending') {
      if (wasActive) {
        ToastService.show(i18n.t('APP.SETTINGS_SCREEN.SUPPORT_PROJECT_SHEET.TEXT_PAYMENT_PENDING'));
      }

      return;
    }

    if (status.status === 'failed') {
      // NOTE: Native purchase errors and receipts must never reach diagnostics.
      Sentry.captureException(new Error('Failed to process a tip'));

      if (wasActive) {
        ToastService.showError();
      }

      return;
    }

    if (status.status === 'entitled') {
      if (status.finishError) {
        Sentry.captureException(new Error('Failed to finish a paid tip'));
      }
    }
  };

  const { connected, reconnect, products, fetchProducts, requestPurchase } = useIAP({
    purchaseFlow,
    onPurchaseFlowOutcome: handlePurchaseOutcome,
    onPurchaseError: handlePurchaseError,
  });

  const fetchTipProducts = useCallback(async (): Promise<void> => {
    if (!connected && !(await reconnect())) {
      throw new Error('Store connection failed');
    }

    await fetchProducts({ skus: configuredTipProducts.map(({ id }) => id), type: 'in-app' });
  }, [connected, reconnect, fetchProducts]);

  const purchaseTip = useCallback(
    async (productId: string): Promise<void> => {
      if (!purchaseFlow || isPurchaseActiveRef.current || !configuredTipProducts.some(({ id }) => id === productId)) {
        return;
      }

      isPurchaseActiveRef.current = true;
      setPurchasingTipId(productId);

      try {
        await requestPurchase({
          request: { apple: { sku: productId }, google: { skus: [productId] } },
          type: 'in-app',
        });
      } catch (error) {
        handlePurchaseError(error);
      }
    },
    [purchaseFlow, requestPurchase, handlePurchaseError],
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
