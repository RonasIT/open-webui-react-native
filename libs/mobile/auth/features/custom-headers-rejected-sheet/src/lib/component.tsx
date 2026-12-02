import { BottomSheetModal } from '@gorhom/bottom-sheet';
import { useSelector } from '@legendapp/state/react';
import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { useQueryClient } from '@tanstack/react-query';
import { router, usePathname } from 'expo-router';
import { Fragment, ReactElement, useEffect, useRef } from 'react';
import { useLogout } from '@open-webui-react-native/mobile/shared/features/use-logout';
import { AppBottomSheet, AppButton, AppText, Icon, View } from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import { navigationConfig } from '@open-webui-react-native/mobile/shared/utils/navigation';
import { useBottomInset } from '@open-webui-react-native/mobile/shared/utils/use-bottom-inset';
import { authService } from '@open-webui-react-native/shared/data-access/api';
import { authState$, customHeadersSignature$ } from '@open-webui-react-native/shared/data-access/auth';
import { getApiUrl } from '@open-webui-react-native/shared/utils/config';

export function CustomHeadersRejectedSheet(): ReactElement {
  const translate = useTranslation('AUTH.CUSTOM_HEADERS_REJECTED_SHEET');
  const queryClient = useQueryClient();
  const { logout } = useLogout();
  const bottomInset = useBottomInset();

  const isCustomHeadersRejected = useSelector(authState$.isCustomHeadersRejected);
  const customHeadersSignature = useSelector(customHeadersSignature$);
  const isEditingCustomHeaders = usePathname().includes('custom-headers');

  const sheetRef = useRef<BottomSheetModal>(null);
  const isPresented = useRef(false);
  const headersSignatureAtOpen = useRef<string | null>(null);

  const handleSignOutPress = (): void => {
    logout({ shouldClearProxyCredentials: true });
  };

  const handleEditHeadersPress = (): void => {
    router.push(`/${navigationConfig.auth.customHeaders({ serverUrl: getApiUrl() })}`);
  };

  const clearRejectedState = (): void => {
    authState$.isCustomHeadersRejected.set(false);
    queryClient.invalidateQueries();
  };

  // NOTE: The sheet follows the flag the api-client raises: concurrent 401s raise it once, any sign-out lowers it.
  // NOTE: Edit headers navigates away; the modal must hide so the form is usable and show again when the person comes back.
  useEffect(() => {
    if (!isCustomHeadersRejected) {
      if (isPresented.current) {
        headersSignatureAtOpen.current = null;
        sheetRef.current?.dismiss();
        isPresented.current = false;
      }

      return;
    }

    headersSignatureAtOpen.current ??= customHeadersSignature;

    if (isEditingCustomHeaders) {
      if (isPresented.current) {
        sheetRef.current?.dismiss();
        isPresented.current = false;
      }

      return;
    }

    sheetRef.current?.present();
    isPresented.current = true;
  }, [customHeadersSignature, isCustomHeadersRejected, isEditingCustomHeaders]);

  // NOTE: The admin may fix headers on the server without editing them here; retry until profile answers again.
  useEffect(() => {
    if (!isCustomHeadersRejected || isEditingCustomHeaders) {
      return;
    }

    const tryProfile = (): void => {
      void authService
        .getProfile()
        .then(() => clearRejectedState())
        .catch(() => undefined);
    };

    tryProfile();
    const timer = setInterval(tryProfile, 10_000);

    return () => clearInterval(timer);
  }, [isCustomHeadersRejected, isEditingCustomHeaders]);

  // NOTE: After Edit headers saves new values, the profile request decides whether the sheet stays up.
  useEffect(() => {
    if (
      !isCustomHeadersRejected ||
      !headersSignatureAtOpen.current ||
      customHeadersSignature === headersSignatureAtOpen.current
    ) {
      return;
    }

    void (async (): Promise<void> => {
      try {
        await authService.getProfile();
        clearRejectedState();
      } catch {
        // Headers still rejected: the sheet stays up.
      }
    })();
  }, [customHeadersSignature, isCustomHeadersRejected]);

  return (
    <Fragment>
      <AppBottomSheet
        ref={sheetRef}
        isDismissible={false}
        isScrollable
        snapPoints={['100%']}
        content={
          <View className='flex-1 gap-16 py-16' style={{ paddingBottom: bottomInset }}>
            <View className='flex-1 items-center justify-center gap-32 py-40'>
              <Icon
                name='sadFace'
                width={120}
                height={120}
                className='color-text-tertiary' />
              <View className='w-full gap-8'>
                <AppText className='text-h3-sm sm:text-h3 font-medium text-center'>{translate('TEXT_TITLE')}</AppText>
                <AppText className='text-md-sm sm:text-md text-center'>{translate('TEXT_DESCRIPTION')}</AppText>
              </View>
            </View>
            <AppButton
              text={translate('BUTTON_EDIT_HEADERS')}
              variant='outline'
              onPress={handleEditHeadersPress} />
            <AppButton
              text={translate('BUTTON_SIGN_OUT')}
              variant='outline'
              onPress={handleSignOutPress} />
          </View>
        }
      />
    </Fragment>
  );
}
