import { BottomSheetModal } from '@gorhom/bottom-sheet';
import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { PropsWithChildren, ReactElement, useEffect, useEffectEvent, useMemo, useRef } from 'react';
import { authState$ } from '@open-webui-react-native/shared/data-access/auth';
import { ToastService } from '@open-webui-react-native/shared/utils/toast-service';
import { SupportProjectSheet } from './components';
import { InAppPurchasesContext } from './context';
import { TipPurchaseStatus } from './enums';
import { useTipProducts } from './hooks/use-tip-products';
import { useTipPurchases } from './hooks/use-tip-purchases';
import { InAppPurchasesContextValue } from './types';

export function InAppPurchasesProvider({ children }: PropsWithChildren): ReactElement {
  const translate = useTranslation('APP.SETTINGS_SCREEN.SUPPORT_PROJECT_SHEET');
  const sheetRef = useRef<BottomSheetModal>(null);

  const purchases = useTipPurchases((status) => {
    if (status === TipPurchaseStatus.SUCCESS) {
      handleClose();
      ToastService.showSuccess(translate('TEXT_THANK_YOU_FOR_SUPPORT'));
    } else if (status === TipPurchaseStatus.PENDING) {
      ToastService.show(translate('TEXT_PAYMENT_PENDING'));
    } else {
      ToastService.showError();
    }
  });

  const { tipProducts, tipProductsStatus, loadTipProducts, resetTipProducts } = useTipProducts(purchases.reconnect);

  const handleClose = (): void => {
    purchases.resetPurchaseFeedback();
    sheetRef.current?.close();
  };

  const handleDismiss = (): void => {
    purchases.resetPurchaseFeedback();
    resetTipProducts();
  };

  const handleSignOut = useEffectEvent(handleClose);

  useEffect(
    () =>
      authState$.isAuthenticated.onChange(({ value }) => {
        if (!value) {
          handleSignOut();
        }
      }),
    [],
  );

  const value = useMemo<InAppPurchasesContextValue>(
    () => ({
      openSupportSheet: () => {
        void loadTipProducts();
        sheetRef.current?.present();
      },
    }),
    [loadTipProducts],
  );

  return (
    <InAppPurchasesContext.Provider value={value}>
      {children}
      <SupportProjectSheet
        ref={sheetRef}
        purchasingProductId={purchases.purchasingProductId}
        tipProducts={tipProducts}
        tipProductsStatus={tipProductsStatus}
        onLoadTipProducts={loadTipProducts}
        onPurchaseTip={purchases.purchaseTip}
        onClose={handleClose}
        onDismiss={handleDismiss}
      />
    </InAppPurchasesContext.Provider>
  );
}
