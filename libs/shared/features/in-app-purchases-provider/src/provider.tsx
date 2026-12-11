import * as Sentry from '@sentry/react-native';
import { onlineManager } from '@tanstack/react-query';
import {
  createPurchaseFlow,
  fetchProducts,
  getAvailablePurchases,
  finishTransaction,
  isUserCancelledError,
  Purchase,
  PurchaseFlowOutcome,
  PurchaseConfirmation,
  useIAP,
} from 'expo-iap';
import { ReactElement, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { appStorageService } from '@open-webui-react-native/shared/data-access/storage';
import { ToastService } from '@open-webui-react-native/shared/utils/toast-service';
import { configuredTipProducts } from './config';
import { InAppPurchasesContext } from './context';
import { InAppPurchasesProviderProps, TipProduct, TipPurchaseRequest } from './types';
import { isRequestedTip } from './utils';

export function InAppPurchasesProvider({ children, onTipPurchased }: InAppPurchasesProviderProps): ReactElement {
  const purchaseRequestRef = useRef<TipPurchaseRequest | null>(null);
  const completedTransactionsRef = useRef(new Set<string>());
  const requestedPendingTipsRef = useRef(new Map<string, string>());
  const pendingGenerationRef = useRef(0);
  const [purchasingTipId, setPurchasingTipId] = useState<string | null>(null);
  const [pendingTips, setPendingTips] = useState<Record<string, string>>({});
  const [purchaseFlow] = useState(() =>
    createPurchaseFlow({
      // NOTE: Supplying finishTransaction leaves listener ownership to useIAP.
      finishTransaction,
      getAvailablePurchases: async () => {
        const generation = pendingGenerationRef.current;
        const purchases = await getAvailablePurchases({ onlyIncludeActiveItemsIOS: false });

        // NOTE: Google drops declined payments. A live pending event makes an older store snapshot stale.
        if (Platform.OS === 'android' && generation === pendingGenerationRef.current) {
          const pendingTransactions = new Set(
            purchases.filter((purchase) => purchase.purchaseState === 'pending').map((purchase) => purchase.id),
          );

          setPendingTips((tips) => {
            const entries = Object.entries(tips).filter(([, transactionId]) => pendingTransactions.has(transactionId));

            return entries.length === Object.keys(tips).length ? tips : Object.fromEntries(entries);
          });
        }

        return purchases;
      },
      isConsumable: (productId) => configuredTipProducts.some(({ id }) => id === productId),
      confirmWithBackend: async (purchase): Promise<PurchaseConfirmation> => {
        if (!configuredTipProducts.some(({ id }) => id === purchase.productId)) {
          throw new Error('Unknown tip product');
        }

        // NOTE: Tips grant no entitlement; persist their paid mark before consume/finish.
        appStorageService.hasTipped.set(true);

        return { status: 'entitled', alreadyGranted: false };
      },
    }),
  );

  const pendingTipIds = useMemo(() => Object.keys(pendingTips), [pendingTips]);

  const clearPendingTip = useCallback((productId: string): void => {
    setPendingTips((tips) =>
      productId in tips ? Object.fromEntries(Object.entries(tips).filter(([id]) => id !== productId)) : tips,
    );
  }, []);

  const handlePurchaseError = useCallback(
    (error: unknown, request: TipPurchaseRequest | null): void => {
      if (
        isUserCancelledError(error) &&
        typeof error === 'object' &&
        error !== null &&
        'productId' in error &&
        typeof error.productId === 'string'
      ) {
        clearPendingTip(error.productId);
        requestedPendingTipsRef.current.delete(error.productId);
      }

      if (!request || request !== purchaseRequestRef.current || request.transactionId !== null) {
        return;
      }

      if (
        typeof error === 'object' &&
        error !== null &&
        'productId' in error &&
        error.productId &&
        error.productId !== request.productId
      ) {
        return;
      }

      purchaseRequestRef.current = null;
      setPurchasingTipId(null);

      if (!isUserCancelledError(error)) {
        ToastService.showError();
      }
    },
    [clearPendingTip],
  );

  const handlePurchaseOutcome = ({ purchase, status }: PurchaseFlowOutcome<Purchase>): void => {
    if (!configuredTipProducts.some(({ id }) => id === purchase.productId)) {
      return;
    }

    const request = purchaseRequestRef.current;

    if (status.status === 'store_pending') {
      pendingGenerationRef.current += 1;
      setPendingTips((tips) =>
        tips[purchase.productId] === purchase.id ? tips : { ...tips, [purchase.productId]: purchase.id },
      );

      if (request?.productId === purchase.productId && request.transactionId === null) {
        requestedPendingTipsRef.current.set(purchase.productId, purchase.purchaseToken || purchase.id);
        purchaseRequestRef.current = null;
        setPurchasingTipId(null);
      }

      return;
    }

    if (status.status === 'failed') {
      // NOTE: Never attach the purchase, receipt or native error to diagnostics.
      Sentry.captureException(new Error('Failed to process a paid tip'));

      if (isRequestedTip(purchase, request)) {
        purchaseRequestRef.current = null;
        setPurchasingTipId(null);
        ToastService.showError();
      }

      return;
    }

    if (status.status !== 'entitled') {
      return;
    }

    clearPendingTip(purchase.productId);

    if (status.finishError) {
      Sentry.captureException(new Error('Failed to finish a paid tip'));
    }

    // NOTE: The SDK can replay a settled outcome while a newer request uses the same SKU.
    const wasCompleted = completedTransactionsRef.current.has(purchase.id);
    completedTransactionsRef.current.add(purchase.id);
    const wasPendingRequest =
      requestedPendingTipsRef.current.get(purchase.productId) === (purchase.purchaseToken || purchase.id);

    if (wasPendingRequest) {
      requestedPendingTipsRef.current.delete(purchase.productId);
    }

    if (!wasCompleted && (isRequestedTip(purchase, request) || (wasPendingRequest && !request))) {
      purchaseRequestRef.current = null;
      setPurchasingTipId(null);
      onTipPurchased();
    }
  };

  const handlePurchase = async (purchase: Purchase): Promise<void> => {
    if (!configuredTipProducts.some(({ id }) => id === purchase.productId)) {
      return;
    }

    const request = purchaseRequestRef.current;

    // NOTE: Use the SDK clock tolerance when matching a store transaction to a device request.
    if (
      purchase.purchaseState === 'purchased' &&
      !completedTransactionsRef.current.has(purchase.id) &&
      isRequestedTip(purchase, request) &&
      request.transactionId === null
    ) {
      request.transactionId = purchase.id;
    }

    await purchaseFlow.processPurchase(purchase);
  };

  const { connected, reconnect, requestPurchase } = useIAP({
    purchaseFlow,
    onPurchaseSuccess: handlePurchase,
    onPurchaseFlowOutcome: handlePurchaseOutcome,
    onPurchaseError: (error) => handlePurchaseError(error, purchaseRequestRef.current),
  });

  const fetchTipProducts = useCallback(async (): Promise<Array<TipProduct>> => {
    if (!connected && !(await reconnect())) {
      throw new Error('Store connection failed');
    }

    const products = await fetchProducts({ skus: configuredTipProducts.map(({ id }) => id), type: 'in-app' });

    return configuredTipProducts.flatMap(({ id, kind }) => {
      const product = products?.find(({ id: fetchedId }) => fetchedId === id);

      return product?.displayPrice ? [{ id, kind, displayPrice: product.displayPrice }] : [];
    });
  }, [connected, reconnect]);

  const purchaseTip = useCallback(
    async (productId: string): Promise<void> => {
      if (
        purchaseRequestRef.current ||
        pendingTipIds.includes(productId) ||
        !configuredTipProducts.some(({ id }) => id === productId)
      ) {
        return;
      }

      const request: TipPurchaseRequest = { productId, startedAt: Date.now(), transactionId: null };
      purchaseRequestRef.current = request;
      setPurchasingTipId(productId);

      try {
        await requestPurchase({
          request: { apple: { sku: productId }, google: { skus: [productId] } },
          type: 'in-app',
        });
      } catch (error) {
        handlePurchaseError(error, request);
      }
    },
    [pendingTipIds, requestPurchase, handlePurchaseError],
  );

  useEffect(() => {
    const recoverTipPurchases = async (): Promise<void> => {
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

  const value = useMemo(
    () => ({
      fetchTipProducts,
      purchaseTip,
      purchasingTipId,
      pendingTipIds,
    }),
    [fetchTipProducts, purchaseTip, purchasingTipId, pendingTipIds],
  );

  return <InAppPurchasesContext.Provider value={value}>{children}</InAppPurchasesContext.Provider>;
}
