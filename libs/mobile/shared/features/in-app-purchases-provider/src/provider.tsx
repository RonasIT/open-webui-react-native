import { BottomSheetModal } from '@gorhom/bottom-sheet';
import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { PropsWithChildren, ReactElement, useMemo, useRef } from 'react';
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
  const isSheetOpenRef = useRef(false);

  const closeSheet = (): void => {
    isSheetOpenRef.current = false;
    sheetRef.current?.close();
  };

  const purchases = useTipPurchases((status) => {
    if (!isSheetOpenRef.current) {
      return;
    }

    if (status === TipPurchaseStatus.SUCCESS) {
      closeSheet();
      ToastService.showSuccess(translate('TEXT_THANK_YOU_FOR_SUPPORT'));
    } else if (status === TipPurchaseStatus.PENDING) {
      ToastService.show(translate('TEXT_PAYMENT_PENDING'));
    } else {
      ToastService.showError();
    }
  });

  const { tipProducts, tipProductsStatus, loadTipProducts, resetTipProducts } = useTipProducts(
    purchases.isConnected,
    purchases.reconnect,
  );

  const value = useMemo<InAppPurchasesContextValue>(
    () => ({
      openSupportSheet: () => {
        isSheetOpenRef.current = true;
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
        onClose={closeSheet}
        onDismiss={() => {
          isSheetOpenRef.current = false;
          resetTipProducts();
        }}
      />
    </InAppPurchasesContext.Provider>
  );
}
