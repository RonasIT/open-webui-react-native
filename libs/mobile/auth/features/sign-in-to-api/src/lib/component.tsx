import { BottomSheetModal } from '@gorhom/bottom-sheet';
import { yupResolver } from '@hookform/resolvers/yup';
import { useSelector } from '@legendapp/state/react';
import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { AxiosError, HttpStatusCode } from 'axios';
import { isEqual } from 'lodash-es';
import { ReactElement, useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { SupportLink } from '@open-webui-react-native/mobile/auth/ui/support-link';
import { ltrLayoutTextStyle } from '@open-webui-react-native/mobile/shared/ui/styles';
import {
  AppButton,
  AppSafeAreaView,
  AppText,
  FormFloatedLabelInput,
  View,
} from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import { navigationConfig, useInitialNavigation } from '@open-webui-react-native/mobile/shared/utils/navigation';
import {
  appConfigurationApi,
  appConfigurationApiConfig,
  authApi,
  Configuration,
  isServerVersionSupported,
  SignInResponse,
} from '@open-webui-react-native/shared/data-access/api';
import { ApiErrorData, isCloudflareAccessError } from '@open-webui-react-native/shared/data-access/api-client';
import { authState$, CustomHeader, getServerCustomHeaders } from '@open-webui-react-native/shared/data-access/auth';
import { appStorageService } from '@open-webui-react-native/shared/data-access/storage';
import { normalizeServerUrl, resolveApiUrl } from '@open-webui-react-native/shared/utils/config';
import { useNavigateOnce } from '@open-webui-react-native/shared/utils/navigation';
import { ToastService } from '@open-webui-react-native/shared/utils/toast-service';
import { CloudflareAccessSheet, CustomHeadersRow } from './components';
import { SignInToApiFormSchema } from './forms';
import { getInitialApiUrl, hasSupportedSignIn, isOpenWebUiConfig, usesEmptyCredentialSignIn } from './utils';

const apiUrlPlaceholder = 'https://yoururl.com/api';

interface ServerCheck {
  apiUrl: string;
  customHeaders: Array<CustomHeader>;
  config?: Configuration;
  error: AxiosError<ApiErrorData> | null;
}

export function SignInToApi(): ReactElement {
  const translate = useTranslation('AUTH.SIGN_IN_TO_API');
  const { resetToCreateChatScreen } = useInitialNavigation();
  const navigateOnce = useNavigateOnce();

  const savedHeadersServerUrl = useSelector(authState$.customHeaders.serverUrl);

  const accessSheetRef = useRef<BottomSheetModal>(null);
  // NOTE: Results are shown only for the address and the custom headers checked by "Continue" here, not for ones
  // cached from earlier: another set of headers is another check.
  // Kept here, not read from the query: a refetch of a server that never answered clears the query's error,
  // so the text under the field would vanish during a repeated check and the layout would jump.
  const [serverCheck, setServerCheck] = useState<ServerCheck>();

  const {
    control,
    getValues,
    formState: { isValid, errors },
  } = useForm<SignInToApiFormSchema>({
    defaultValues: new SignInToApiFormSchema({
      url: getInitialApiUrl(appStorageService.apiUrl.get() ?? '', savedHeadersServerUrl),
    }),
    resolver: yupResolver(SignInToApiFormSchema.validationSchema),
    mode: 'onChange',
  });
  const url = useWatch({ control, name: 'url' });

  const serverUrl = normalizeServerUrl(url);
  const apiUrl = resolveApiUrl(serverUrl);

  const { fetchStatus, refetch } = appConfigurationApi.useGetServerConfiguration(apiUrl, { enabled: false });
  const { mutate: signIn, isPending: isSigningIn } = authApi.useSignInWithEmailPassword({});
  const customHeaders = useSelector(() => getServerCustomHeaders(apiUrl));

  // NOTE: Offline the check is paused rather than failed, so the field stays locked until it ends.
  const isChecking = fetchStatus !== 'idle';
  const checkResult =
    serverCheck?.apiUrl === apiUrl && isEqual(serverCheck.customHeaders, customHeaders) ? serverCheck : undefined;
  const isAccessRequired = isCloudflareAccessError(checkResult?.error);
  // NOTE: The headers row waits for a valid address too: there is no server to bind headers to without one.
  const isContinueDisabled = !isValid || !serverUrl;

  const handleSignInWithoutAuth = (response: SignInResponse): void => {
    if (!response.token) {
      return;
    }

    resetToCreateChatScreen();
    setTimeout(() => ToastService.showSuccess(translate('TEXT_YOU_LOGGED_IN')), 250);
  };

  // NOTE: The check runs only here, never while the address is typed.
  const handleContinue = async (isAfterAccessPass?: boolean): Promise<void> => {
    if (isContinueDisabled) {
      return;
    }

    const result = await refetch();
    setServerCheck({ apiUrl, customHeaders, config: result.data, error: result.error });

    if (normalizeServerUrl(getValues('url')) !== serverUrl) {
      return;
    }

    if (isCloudflareAccessError(result.error)) {
      accessSheetRef.current?.present();

      return;
    }

    if (result.isError || !isOpenWebUiConfig(result.data) || !isServerVersionSupported(result.data.version)) {
      return;
    }

    authState$.selectServer(apiUrl);
    appStorageService.apiUrl.set(serverUrl);

    if (!hasSupportedSignIn(result.data)) {
      return;
    }

    if (isAfterAccessPass) {
      ToastService.showSuccess(translate('TEXT_SIGNED_IN_TO_CLOUDFLARE_ACCESS'));
    }

    if (usesEmptyCredentialSignIn(result.data)) {
      signIn({ email: '', password: '' }, { onSuccess: handleSignInWithoutAuth });

      return;
    }

    navigateOnce(`/${navigationConfig.auth.signIn}`);
  };

  const handleAccessPass = (value: string): void => {
    accessSheetRef.current?.dismiss();
    authState$.setAccessPass({ serverUrl: apiUrl, value });
    handleContinue(true);
  };

  const getErrorText = (): string | undefined => {
    if (errors.url) {
      return errors.url.message;
    }

    if (!checkResult || isAccessRequired) {
      return;
    }

    const { config, error } = checkResult;

    if (error) {
      const responseStatus = error.response?.status;

      // NOTE: Open WebUI answers its public config with 200, so a 401 or 403 with custom headers set is the proxy
      // refusing them. Cloudflare Access sends no `www-authenticate` for a refused service token, which is why
      // it is not taken for an Access page above.
      const isRefused = responseStatus === HttpStatusCode.Unauthorized || responseStatus === HttpStatusCode.Forbidden;

      if (checkResult.customHeaders.length > 0 && isRefused) {
        return translate('TEXT_CUSTOM_HEADERS_REJECTED');
      }

      return !responseStatus || responseStatus >= HttpStatusCode.InternalServerError
        ? translate('TEXT_SERVER_UNREACHABLE')
        : translate('TEXT_NOT_OPEN_WEBUI_SERVER');
    }

    if (!config) {
      return;
    }

    if (!isOpenWebUiConfig(config)) {
      return translate('TEXT_NOT_OPEN_WEBUI_SERVER');
    }

    if (!isServerVersionSupported(config.version)) {
      return translate('TEXT_SERVER_TOO_OLD', {
        version: config.version,
        minVersion: appConfigurationApiConfig.minServerVersion,
      });
    }

    if (hasSupportedSignIn(config)) {
      return;
    }

    const hasOtherSignIn = Object.keys(config.oauth?.providers ?? {}).length > 0;

    return hasOtherSignIn ? translate('TEXT_SSO_PROVIDER_NOT_SUPPORTED') : translate('TEXT_SSO_MISCONFIGURED');
  };

  return (
    <AppSafeAreaView
      testID='connect-screen'
      edges={['bottom']}
      className='flex-1 pt-32'>
      <AppText className='text-h2-sm sm:text-h2 font-medium mb-24'>{translate('TEXT_TITLE')}</AppText>
      <View className='w-full gap-16'>
        <AppText className='text-md-sm sm:text-md'>{translate('TEXT_DESCRIPTION')}</AppText>
        <FormFloatedLabelInput
          name='url'
          testID='connect-api-url'
          control={control}
          editable={!isChecking && !isSigningIn}
          autoCapitalize='none'
          autoCorrect={false}
          secureTextEntry={false}
          returnKeyType='go'
          keyboardType='url'
          placeholder={apiUrlPlaceholder}
          label={translate('TEXT_API_URL')}
          style={ltrLayoutTextStyle}
          onSubmitEditing={() => handleContinue()}
          enablesReturnKeyAutomatically={true}
          error={getErrorText()}
          helperText={isAccessRequired ? translate('TEXT_PROTECTED_BY_CLOUDFLARE_ACCESS') : undefined}
        />
        <CustomHeadersRow
          count={customHeaders.length}
          isDisabled={isChecking || isContinueDisabled}
          onPress={() => navigateOnce(`/${navigationConfig.auth.customHeaders({ serverUrl })}`)} />
        <AppButton
          text={translate('BUTTON_CONTINUE')}
          testID='connect-continue'
          disabled={isContinueDisabled}
          isLoading={isChecking || isSigningIn}
          onPress={() => handleContinue()}
        />
      </View>
      <SupportLink />
      <CloudflareAccessSheet
        ref={accessSheetRef}
        serverUrl={apiUrl}
        onClose={() => accessSheetRef.current?.dismiss()}
        onAccessPass={handleAccessPass}
      />
    </AppSafeAreaView>
  );
}
