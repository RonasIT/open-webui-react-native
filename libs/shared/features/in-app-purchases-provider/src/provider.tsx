import * as Sentry from '@sentry/react-native';
import { onlineManager } from '@tanstack/react-query';
import {
  createPurchaseFlow,
  fetchProducts as fetchStoreProducts,
  Purchase,
  PurchaseConfirmation,
  PurchaseFlow,
  PurchaseFlowOutcome,
  useIAP,
} from 'expo-iap';
import { PropsWithChildren, ReactElement, useCallback, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import { appStorageService } from '@open-webui-react-native/shared/data-access/storage';
import { configuredTipProducts } from './config';
import { InAppPurchasesContext } from './context';
import { InAppPurchasesContextValue, TipProduct } from './types';
import { TipPurchaseCoordinator } from './utils';

export function InAppPurchasesProvider({ children }: PropsWithChildren): ReactElement {
  const [purchasingTipId, setPurchasingTipId] = useState<string | null>(null);
  const [purchaseFlow, setPurchaseFlow] = useState<PurchaseFlow<Purchase>>();
  const [coordinator] = useState(() => new TipPurchaseCoordinator(setPurchasingTipId));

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

    coordinator.handleOutcome({ purchase, status });
  };

  const { connected, reconnect, requestPurchase } = useIAP({
    purchaseFlow,
    onPurchaseFlowOutcome: handlePurchaseOutcome,
    onPurchaseError: (error): void => coordinator.handleError(error),
  });

  const fetchTipProducts = useCallback(async (): Promise<Array<TipProduct>> => {
    if (!connected && !(await reconnect())) {
      throw new Error('Store connection failed');
    }

    const result = await fetchStoreProducts({ skus: configuredTipProducts.map(({ id }) => id), type: 'in-app' });

    return configuredTipProducts.flatMap(({ id, kind }) => {
      const product = result?.find((item) => item.id === id);

      return product?.displayPrice ? [{ id, kind, displayPrice: product.displayPrice }] : [];
    });
  }, [connected, reconnect]);

  const purchaseTip = useCallback(
    async (productId: string): Promise<void> => {
      if (!purchaseFlow || !configuredTipProducts.some(({ id }) => id === productId)) {
        return;
      }

      const requestId = coordinator.begin(productId);

      if (requestId === undefined) {
        return;
      }

      try {
        await requestPurchase({
          request: { apple: { sku: productId }, google: { skus: [productId] } },
          type: 'in-app',
        });
      } catch (error) {
        coordinator.handleError(error, requestId);
      } finally {
        coordinator.finishDispatch(requestId);
      }
    },
    [purchaseFlow, requestPurchase, coordinator],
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

    return (): void => {
      flow.dispose();
      coordinator.dispose();
    };
  }, [coordinator]);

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

  const subscribeToTips = useCallback<InAppPurchasesContextValue['subscribeToTips']>(
    (listener) => coordinator.subscribe(listener),
    [coordinator],
  );
  const value = useMemo(
    () => ({
      fetchTipProducts,
      purchaseTip,
      purchasingTipId,
      subscribeToTips,
    }),
    [fetchTipProducts, purchaseTip, purchasingTipId, subscribeToTips],
  );

  return <InAppPurchasesContext.Provider value={value}>{children}</InAppPurchasesContext.Provider>;
}
