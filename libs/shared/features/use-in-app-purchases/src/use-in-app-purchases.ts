import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import * as Sentry from '@sentry/react-native';
import { fetchProducts, isUserCancelledError, Purchase, useIAP } from 'expo-iap';
import { useRef } from 'react';
import { appStorageService } from '@open-webui-react-native/shared/data-access/storage';
import { ToastService } from '@open-webui-react-native/shared/utils/toast-service';
import { configuredTipProducts } from './config';
import { inAppPurchasesState$ } from './state';
import { TipProduct } from './types';

export interface InAppPurchasesUsage {
  fetchTipProducts: () => Promise<Array<TipProduct>>;
  purchaseTip: (productId: string) => Promise<void>;
}

export function useInAppPurchases(): InAppPurchasesUsage {
  const translate = useTranslation('APP.SETTINGS_SCREEN.SUPPORT_PROJECT_SHEET');
  const purchaseRequestRef = useRef<{ isPaid: boolean } | null>(null);

  const handlePurchaseError = (error: unknown, request: typeof purchaseRequestRef.current): void => {
    if (!request || request !== purchaseRequestRef.current || request.isPaid) {
      return;
    }

    if (
      typeof error === 'object' &&
      error !== null &&
      'productId' in error &&
      error.productId &&
      error.productId !== inAppPurchasesState$.purchasingTipId.peek()
    ) {
      return;
    }

    purchaseRequestRef.current = null;
    inAppPurchasesState$.purchasingTipId.set(null);

    if (!isUserCancelledError(error)) {
      ToastService.showError();
    }
  };

  const handlePurchaseSuccess = async (purchase: Purchase): Promise<void> => {
    if (purchase.purchaseState !== 'purchased' || !configuredTipProducts.some(({ id }) => id === purchase.productId)) {
      return;
    }

    const activeRequest =
      inAppPurchasesState$.purchasingTipId.peek() === purchase.productId ? purchaseRequestRef.current : null;
    const request = activeRequest?.isPaid ? null : activeRequest;

    if (request) {
      request.isPaid = true;
    }

    try {
      await finishTransaction({ purchase, isConsumable: true });
    } catch {
      // NOTE: A failed finish does not undo payment; never attach a purchase or its receipt to diagnostics.
      Sentry.captureException(new Error('Failed to finish a paid tip'));
    }

    try {
      appStorageService.hasTipped.set(true);
    } catch {
      Sentry.captureException(new Error('Failed to persist a paid tip'));
    }

    if (request && request === purchaseRequestRef.current) {
      purchaseRequestRef.current = null;
      inAppPurchasesState$.purchasingTipId.set(null);
      inAppPurchasesState$.isSupportProjectSheetOpen.set(false);
      ToastService.showSuccess(translate('TEXT_THANK_YOU_FOR_SUPPORT'));
    }
  };

  // NOTE: Mount once above the locale-keyed app so navigation and language changes cannot interrupt payment.
  const { connected, reconnect, requestPurchase, finishTransaction } = useIAP({
    onPurchaseSuccess: handlePurchaseSuccess,
    onPurchaseError: (error) => handlePurchaseError(error, purchaseRequestRef.current),
  });

  const fetchTipProducts = async (): Promise<Array<TipProduct>> => {
    if (!connected && !(await reconnect())) {
      throw new Error('Store connection failed');
    }

    const products = await fetchProducts({ skus: configuredTipProducts.map(({ id }) => id), type: 'in-app' });

    return configuredTipProducts.flatMap(({ id, kind }) => {
      const product = products?.find(({ id: fetchedId }) => fetchedId === id);

      return product?.displayPrice ? [{ id, kind, displayPrice: product.displayPrice }] : [];
    });
  };

  const purchaseTip = async (productId: string): Promise<void> => {
    if (purchaseRequestRef.current) {
      return;
    }

    const request = { isPaid: false };
    purchaseRequestRef.current = request;
    inAppPurchasesState$.purchasingTipId.set(productId);

    try {
      await requestPurchase({
        request: { apple: { sku: productId }, google: { skus: [productId] } },
        type: 'in-app',
      });
    } catch (error) {
      handlePurchaseError(error, request);
    }
  };

  return { fetchTipProducts, purchaseTip };
}
