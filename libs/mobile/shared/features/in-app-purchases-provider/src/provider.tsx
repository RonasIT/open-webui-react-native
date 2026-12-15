import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { PropsWithChildren, ReactElement, useCallback, useEffect, useEffectEvent, useMemo, useRef } from 'react';
import { appState$ } from '@open-webui-react-native/shared/data-access/app-state';
import { authState$ } from '@open-webui-react-native/shared/data-access/auth';
import { appStorageService } from '@open-webui-react-native/shared/data-access/storage';
import { ToastService } from '@open-webui-react-native/shared/utils/toast-service';
import { SupportProjectSheet, SupportProjectSheetMethods } from './components';
import { supportSheetNewChatNumber } from './config';
import { InAppPurchasesContext } from './context';
import { TipPurchaseStatus } from './enums';
import { useTipProducts } from './hooks/use-tip-products';
import { useTipPurchases } from './hooks/use-tip-purchases';
import { InAppPurchasesContextValue } from './types';

export function InAppPurchasesProvider({ children }: PropsWithChildren): ReactElement {
  const translate = useTranslation('APP.SETTINGS_SCREEN.SUPPORT_PROJECT_SHEET');
  const sheetRef = useRef<SupportProjectSheetMethods>(null);
  const isPresented = useRef(false);
  const isSupportSheetPending = useRef(false);

  const purchases = useTipPurchases((status) => {
    if (status === TipPurchaseStatus.SUCCESS) {
      handleClose();
      ToastService.showSuccess(translate('TEXT_THANK_YOU_FOR_SUPPORT'));
    } else if (status === TipPurchaseStatus.RESTORED) {
      handleClose();
      ToastService.showSuccess(translate('TEXT_TIP_RESTORED'));
    } else if (status === TipPurchaseStatus.RECOVERY_FAILED) {
      ToastService.showError(translate('TEXT_TIP_RECOVERY_FAILED'));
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
    isPresented.current = false;
    purchases.resetPurchaseFeedback();
    resetTipProducts();
  };

  const openSupportSheet = useCallback((): void => {
    void loadTipProducts();
    sheetRef.current?.present();
    isPresented.current = true;
  }, [loadTipProducts]);

  // NOTE: The shown mark is written before the sheet is presented: if the app is killed with
  // the sheet open, no dismiss callback runs, and the sheet must still never come back.
  const showSupportSheet = useCallback((): void => {
    if (appStorageService.hasTipped.getBoolean() || appStorageService.supportSheetShownAt.get()) {
      return;
    }

    appStorageService.supportSheetShownAt.set(String(Date.now()));
    openSupportSheet();
  }, [openSupportSheet]);

  const handleNewChatReplyFinished = useCallback(
    (chatId: string): void => {
      // NOTE: A relaunch restores the new-chat screen with the reply already finished, so the
      // chat reports the same chat again; the last counted id keeps the counter honest.
      if (appStorageService.supportSheetLastCountedChatId.get() === chatId) {
        return;
      }

      appStorageService.supportSheetLastCountedChatId.set(chatId);

      const newChatsCount = (Number(appStorageService.newChatsCount.get()) || 0) + 1;

      appStorageService.newChatsCount.set(String(newChatsCount));

      if (newChatsCount < supportSheetNewChatNumber) {
        return;
      }

      // NOTE: Presenting under the voice-mode modal would hide the sheet behind it while the
      // shown mark already burns the one showing. Wait for the modal to close (the subscription
      // below); a kill in between leaves the counter at the threshold, so the next new chat
      // shows the sheet instead of it being lost.
      if (appState$.isVoiceModeOpen.get()) {
        isSupportSheetPending.current = true;

        return;
      }

      showSupportSheet();
    },
    [showSupportSheet],
  );

  // NOTE: Signing out happens outside the authorised UI. dismiss() unmounts the sheet even when
  // another modal has minimised it, where close() would be ignored and the sheet would reappear
  // over the sign-in screen. Dismissing a modal that is not presented leaves it stuck in
  // DISMISSING and blocks the next present, so only a shown sheet is dismissed. The purchase
  // flow itself is device-bound (tips are not tied to the Open WebUI account), so it is not
  // recreated here; only this session's pending notifications are dropped.
  const handleSignOut = useEffectEvent((): void => {
    purchases.resetPurchaseFeedback();
    resetTipProducts();
    isSupportSheetPending.current = false;

    if (isPresented.current) {
      sheetRef.current?.dismiss();
      isPresented.current = false;
    }
  });

  useEffect(
    () =>
      authState$.isAuthenticated.onChange(({ value }) => {
        if (!value) {
          handleSignOut();
        }
      }),
    [],
  );

  useEffect(
    () =>
      appState$.isVoiceModeOpen.onChange(({ value }) => {
        if (!value && isSupportSheetPending.current) {
          isSupportSheetPending.current = false;
          showSupportSheet();
        }
      }),
    [showSupportSheet],
  );

  const value = useMemo<InAppPurchasesContextValue>(
    () => ({
      openSupportSheet,
      handleNewChatReplyFinished,
    }),
    [openSupportSheet, handleNewChatReplyFinished],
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
