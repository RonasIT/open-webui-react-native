import * as Sentry from '@sentry/react-native';
import { onlineManager } from '@tanstack/react-query';
import {
  createPurchaseFlow,
  ErrorCode,
  fetchProducts as fetchStoreProducts,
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
import { configuredTipProducts } from './config';
import { InAppPurchasesContext } from './context';
import { TipPurchaseStatus } from './enums';
import { TipProduct, TipPurchaseState } from './types';

export function InAppPurchasesProvider({ children }: PropsWithChildren): ReactElement {
  const [purchaseFlow, setPurchaseFlow] = useState<PurchaseFlow<Purchase>>();
  const [purchaseState, setPurchaseState] = useState<TipPurchaseState>({
    productId: null,
    isChecking: false,
    paidRevision: 0,
    pendingProductIds: [],
    notice: null,
  });
  const purchaseStateRef = useRef(purchaseState);
  const isDispatchingRef = useRef(false);
  const lastPaidKeyRef = useRef<string | null>(null);

  const updatePurchaseState = useCallback((change: (state: TipPurchaseState) => TipPurchaseState): void => {
    const next = change(purchaseStateRef.current);
    purchaseStateRef.current = next;
    setPurchaseState(next);
  }, []);

  const handlePurchaseError = useCallback((error: unknown): void => {
    const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;
    const productId = typeof error === 'object' && error !== null && 'productId' in error ? error.productId : undefined;
    const currentProductId = purchaseStateRef.current.productId;

    if (
      code === ErrorCode.PurchaseInProgress ||
      currentProductId === null ||
      (typeof productId === 'string' && productId !== currentProductId)
    ) {
      return;
    }

    updatePurchaseState((state) => ({
      ...state,
      productId: null,
      pendingProductIds: code === ErrorCode.DeferredPayment && !state.pendingProductIds.includes(currentProductId)
        ? [...state.pendingProductIds, currentProductId]
        : state.pendingProductIds,
      notice: isUserCancelledError(error)
        ? state.notice
        : { status: code === ErrorCode.DeferredPayment ? TipPurchaseStatus.PENDING : TipPurchaseStatus.FAILED },
    }));
  }, [updatePurchaseState]);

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

    if (status.status !== 'entitled' && status.status !== 'store_pending' && status.status !== 'failed') {
      return;
    }

    const key = `${purchase.store}:${purchase.store === 'google' ? purchase.purchaseToken || purchase.id : purchase.id}`;
    const isNewPaid = status.status === 'entitled' && lastPaidKeyRef.current !== key;

    if (status.status === 'entitled' && !isNewPaid && !purchaseStateRef.current.isChecking) {
      return;
    }

    if (status.status === 'entitled') {
      lastPaidKeyRef.current = key;
    }

    updatePurchaseState((state) => ({
      ...state,
      productId: state.productId === purchase.productId ? null : state.productId,
      paidRevision: state.paidRevision + Number(isNewPaid),
      pendingProductIds: status.status === 'entitled'
        ? state.pendingProductIds.filter((id) => id !== purchase.productId)
        : status.status === 'store_pending' && !state.pendingProductIds.includes(purchase.productId)
          ? [...state.pendingProductIds, purchase.productId]
          : state.pendingProductIds,
      notice: state.productId === purchase.productId && status.status !== 'entitled'
        ? { status: status.status === 'store_pending' ? TipPurchaseStatus.PENDING : TipPurchaseStatus.FAILED }
        : state.notice,
    }));
  };

  const { connected, reconnect, requestPurchase } = useIAP({
    purchaseFlow,
    onPurchaseFlowOutcome: handlePurchaseOutcome,
    onPurchaseError: handlePurchaseError,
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
      if (
        !purchaseFlow ||
        isDispatchingRef.current ||
        purchaseStateRef.current.productId !== null ||
        !configuredTipProducts.some(({ id }) => id === productId)
      ) {
        return;
      }

      isDispatchingRef.current = true;
      updatePurchaseState((state) => ({ ...state, productId, isChecking: true, notice: null }));

      try {
        let outcomes: Array<PurchaseFlowOutcome<Purchase>>;

        try {
          outcomes = await purchaseFlow.recoverPurchases();
        } catch {
          Sentry.captureException(new Error('Failed to check tip purchases'));
          updatePurchaseState((state) => state.productId === null ? state : ({
            ...state,
            productId: null,
            notice: { status: TipPurchaseStatus.FAILED },
          }));

          return;
        }

        if (purchaseStateRef.current.productId === null) {
          return;
        }

        if (purchaseStateRef.current.pendingProductIds.includes(productId)) {
          updatePurchaseState((state) => ({ ...state, productId: null, notice: { status: TipPurchaseStatus.PENDING } }));

          return;
        }

        if (outcomes.some(({ purchase }) => purchase.productId === productId)) {
          updatePurchaseState((state) => ({ ...state, productId: null, notice: { status: TipPurchaseStatus.FAILED } }));

          return;
        }

        updatePurchaseState((state) => ({ ...state, isChecking: false }));

        try {
          await requestPurchase({
            request: { apple: { sku: productId }, google: { skus: [productId] } },
            type: 'in-app',
          });
        } catch (error) {
          handlePurchaseError(error);
        }
      } finally {
        isDispatchingRef.current = false;
        updatePurchaseState((state) => ({ ...state, isChecking: false }));
      }
    },
    [purchaseFlow, requestPurchase, handlePurchaseError, updatePurchaseState],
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

  const value = useMemo(
    () => ({
      fetchTipProducts,
      purchaseTip,
      purchaseState,
    }),
    [fetchTipProducts, purchaseTip, purchaseState],
  );

  return <InAppPurchasesContext.Provider value={value}>{children}</InAppPurchasesContext.Provider>;
}
