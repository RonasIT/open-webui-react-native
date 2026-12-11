import { BottomSheetModal } from '@gorhom/bottom-sheet';
import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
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
import { ToastService } from '@open-webui-react-native/shared/utils/toast-service';
import { SupportProjectSheet } from './components';
import { configuredTipProducts, tipProductsCount } from './config';
import { InAppPurchasesContext } from './context';
import { TipProductsStatus, TipPurchaseStatus } from './enums';
import { TipProduct, TipPurchaseState } from './types';

export function InAppPurchasesProvider({ children }: PropsWithChildren): ReactElement {
  const translate = useTranslation('APP.SETTINGS_SCREEN.SUPPORT_PROJECT_SHEET');

  const [purchaseFlow, setPurchaseFlow] = useState<PurchaseFlow<Purchase>>();
  const [purchaseState, setPurchaseState] = useState<TipPurchaseState>({
    productId: null,
    isChecking: false,
    notice: null,
  });
  const [tipProducts, setTipProducts] = useState<Array<TipProduct>>([]);
  const [tipProductsStatus, setTipProductsStatus] = useState(TipProductsStatus.IDLE);
  const purchaseStateRef = useRef(purchaseState);
  const isDispatchingRef = useRef(false);
  const lastPaidKeyRef = useRef<string | null>(null);
  const supportProjectSheetRef = useRef<BottomSheetModal>(null);
  const isSupportSheetOpenRef = useRef(false);

  const updatePurchaseState = useCallback((change: (state: TipPurchaseState) => TipPurchaseState): void => {
    const next = change(purchaseStateRef.current);
    purchaseStateRef.current = next;
    setPurchaseState(next);
  }, []);

  const closeSupportSheet = useCallback((): void => {
    isSupportSheetOpenRef.current = false;
    supportProjectSheetRef.current?.close();
  }, []);

  const showPendingNotice = useCallback((): void => {
    const { notice, productId, isChecking } = purchaseStateRef.current;

    if (!notice || productId !== null || isChecking) {
      return;
    }

    updatePurchaseState((state) => ({ ...state, notice: null }));

    if (!isSupportSheetOpenRef.current) {
      return;
    }

    if (notice.status === TipPurchaseStatus.SUCCESS) {
      closeSupportSheet();
      ToastService.showSuccess(translate('TEXT_THANK_YOU_FOR_SUPPORT'));
    } else if (notice.status === TipPurchaseStatus.PENDING) {
      ToastService.show(translate('TEXT_PAYMENT_PENDING'));
    } else {
      ToastService.showError();
    }
  }, [closeSupportSheet, translate, updatePurchaseState]);

  const handlePurchaseError = useCallback(
    (error: unknown): void => {
      const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;
      const productId =
        typeof error === 'object' && error !== null && 'productId' in error ? error.productId : undefined;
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
        notice:
          isUserCancelledError(error) || state.notice?.status === TipPurchaseStatus.SUCCESS
            ? state.notice
            : { status: code === ErrorCode.DeferredPayment ? TipPurchaseStatus.PENDING : TipPurchaseStatus.FAILED },
      }));
      showPendingNotice();
    },
    [showPendingNotice, updatePurchaseState],
  );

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
      notice:
        status.status === 'entitled'
          ? isNewPaid
            ? { status: TipPurchaseStatus.SUCCESS }
            : state.notice
          : state.productId === purchase.productId && state.notice?.status !== TipPurchaseStatus.SUCCESS
            ? { status: status.status === 'store_pending' ? TipPurchaseStatus.PENDING : TipPurchaseStatus.FAILED }
            : state.notice,
    }));
    showPendingNotice();
  };

  const { connected, reconnect, requestPurchase } = useIAP({
    purchaseFlow,
    onPurchaseFlowOutcome: handlePurchaseOutcome,
    onPurchaseError: handlePurchaseError,
  });

  const loadTipProducts = async (): Promise<void> => {
    const areTipProductsLoaded =
      tipProductsStatus === TipProductsStatus.READY && tipProducts.length === tipProductsCount;

    if (tipProductsStatus === TipProductsStatus.LOADING || areTipProductsLoaded) {
      return;
    }

    setTipProductsStatus(TipProductsStatus.LOADING);

    try {
      if (!connected && !(await reconnect())) {
        throw new Error('Store connection failed');
      }

      const result = await fetchStoreProducts({ skus: configuredTipProducts.map(({ id }) => id), type: 'in-app' });

      setTipProducts(
        configuredTipProducts.flatMap(({ id, kind }) => {
          const product = result?.find((item) => item.id === id);

          return product?.displayPrice ? [{ id, kind, displayPrice: product.displayPrice }] : [];
        }),
      );
      setTipProductsStatus(TipProductsStatus.READY);
    } catch {
      setTipProductsStatus(TipProductsStatus.ERROR);
    }
  };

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
          updatePurchaseState((state) =>
            state.productId === null
              ? state
              : {
                  ...state,
                  productId: null,
                  notice:
                    state.notice?.status === TipPurchaseStatus.SUCCESS
                      ? state.notice
                      : { status: TipPurchaseStatus.FAILED },
                },
          );

          return;
        }

        if (purchaseStateRef.current.productId === null) {
          return;
        }

        if (outcomes.some(({ purchase }) => purchase.productId === productId)) {
          updatePurchaseState((state) => ({
            ...state,
            productId: null,
            notice:
              state.notice?.status === TipPurchaseStatus.SUCCESS
                ? state.notice
                : { status: TipPurchaseStatus.FAILED },
          }));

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
        showPendingNotice();
      }
    },
    [purchaseFlow, requestPurchase, handlePurchaseError, showPendingNotice, updatePurchaseState],
  );

  const openSupportSheet = useCallback((): void => {
    isSupportSheetOpenRef.current = true;
    updatePurchaseState((state) => ({ ...state, notice: null }));
    supportProjectSheetRef.current?.present();
  }, [updatePurchaseState]);

  const handleSupportSheetDismiss = (): void => {
    isSupportSheetOpenRef.current = false;
  };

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
      openSupportSheet,
    }),
    [openSupportSheet],
  );

  return (
    <InAppPurchasesContext.Provider value={value}>
      {children}
      <SupportProjectSheet
        ref={supportProjectSheetRef}
        purchasingProductId={purchaseState.productId}
        isChecking={purchaseState.isChecking}
        tipProducts={tipProducts}
        tipProductsStatus={tipProductsStatus}
        onLoadTipProducts={loadTipProducts}
        onRetryTipProductsLoad={loadTipProducts}
        onPurchaseTip={purchaseTip}
        onClose={closeSupportSheet}
        onDismiss={handleSupportSheetDismiss}
      />
    </InAppPurchasesContext.Provider>
  );
}
