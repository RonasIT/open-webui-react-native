import { useSelector } from '@legendapp/state/react';
import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { plainToInstance } from 'class-transformer';
import { ReactElement, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { WebView, WebViewMessageEvent, WebViewNavigation } from 'react-native-webview';
import { commonStyle } from '@open-webui-react-native/mobile/shared/ui/styles';
import {
  AppPressable,
  AppSafeAreaView,
  AppSpinner,
  AppText,
  FullScreenModal,
  View,
} from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import { authApi, authService, MfaChallenge, Provider } from '@open-webui-react-native/shared/data-access/api';
import {
  isSsoSignInRedirect,
  PendingSsoSignIn,
  sessionService,
} from '@open-webui-react-native/shared/data-access/api-client';
import { authState$, getServerCustomHeaders, toRequestHeaders } from '@open-webui-react-native/shared/data-access/auth';
import { appStorageService } from '@open-webui-react-native/shared/data-access/storage';
import { getApiUrl, getHost, isSameServer } from '@open-webui-react-native/shared/utils/config';
import { ToastService } from '@open-webui-react-native/shared/utils/toast-service';
import { WebViewMessageType } from './enums';
import { useOauthNativeJar } from './hooks';
import { buildSignInPageScaleScript, mfaChallengeCaptureScript, mobileUserAgent, tokenCaptureScript } from './script';
import {
  buildOauthServerUrl,
  buildWebViewSource,
  isMfaOrPendingApprovalUrl,
  isOauthServerRedirectTarget,
  readRedirectUrlQueryParam,
} from './utils';
import type { ShouldStartLoadRequest, WebViewSourceUri } from 'react-native-webview/lib/WebViewTypes';

// If the token cookie doesn't appear shortly after we land back on Open WebUI,
// fail loudly instead of leaving the user on a stuck spinner.
const TOKEN_CAPTURE_TIMEOUT = 10000;

// Path portion of a URL, without query/hash. We match on PATH (not host) because
// the IdP (e.g. Keycloak) may be reverse-proxied under the SAME origin as Open
// WebUI, in which case a host-based check can never tell them apart.
const getPath = (url: string): string =>
  url
    .replace(/^https?:\/\/[^/]+/i, '')
    .split('?')[0]
    .split('#')[0];

export type OauthWebViewProps = {
  isVisible: boolean;
  provider: Provider;
  pendingSignIn: PendingSsoSignIn | null;
  onClose: () => void;
  onGetToken: (token: string) => void;
  onMfaChallenge: (challenge: MfaChallenge) => void;
};

export function OauthWebView({
  isVisible,
  provider,
  pendingSignIn,
  onClose,
  onGetToken,
  onMfaChallenge,
}: OauthWebViewProps): ReactElement {
  const translate = useTranslation('AUTH.SIGN_IN.OAUTH_WEB_VIEW_MODAL');
  // NOTE: react-native-webview 14 defaults the generic to `undefined`, which makes its props `never`.
  const webViewRef = useRef<WebView<object>>(null);
  const isTokenCaptured = useRef(false);
  const captureTokenTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const apiUrl = getApiUrl();
  const apiHost = getHost(apiUrl);
  const customHeaders = useSelector(() => getServerCustomHeaders(apiUrl));
  const accessPass = useSelector(authState$.accessPass);
  const accessPassValue = accessPass && isSameServer(accessPass.serverUrl, apiUrl) ? accessPass.value : undefined;
  const serverHeaders = customHeaders.length ? toRequestHeaders(customHeaders) : undefined;
  const { mutateAsync: exchangeSsoSignInCode } = authApi.useExchangeSsoSignInCode();
  const { isWebViewReady, isAndroidPassSet, writeAndroidPass } = useOauthNativeJar({
    isVisible,
    apiUrl,
    accessPassValue,
  });
  // NOTE: Without a sign-in request (Open WebUI 0.12.0–0.13.0) the token is read from the page; remove with 0.13.0
  // support, together with `tokenCaptureScript` and `mfaChallengeCaptureScript`.
  const loginUrl = pendingSignIn
    ? `${apiUrl}/auth/sessions/${pendingSignIn.sessionId}?provider=${provider}`
    : `${apiUrl}/oauth/${provider}/login`;
  // NOTE: `onNavigationStateChange` fires more than once per redirect_url; the ref avoids reloading the same URL
  // in a loop when we set `webViewSource` with custom headers after a proxy gateway page.
  const androidProxyRedirectHandled = useRef<string | null>(null);

  const startsOnAndroidBlankPage = Platform.OS === 'android' && !!accessPassValue;
  const [webViewSource, setWebViewSource] = useState<WebViewSourceUri>(() =>
    buildWebViewSource(startsOnAndroidBlankPage ? 'about:blank' : loginUrl, serverHeaders),
  );

  // Spinner is driven by the real page-load state and the token-validation step.
  const [isPageLoading, setIsPageLoading] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  // Whether the WebView is currently on a cross-origin IdP page (e.g. Google).
  // We suppress the page-load spinner there: on Android some IdP pages don't fire
  // `onLoadEnd` reliably, which would leave the loader stuck over an otherwise-usable
  // login page. This only gates the spinner — success is still detected by path below.
  const [isOnProviderPage, setIsOnProviderPage] = useState(false);

  const clearCaptureTimeout = (): void => {
    if (captureTokenTimeout.current) {
      clearTimeout(captureTokenTimeout.current);
      captureTokenTimeout.current = null;
    }
  };

  const handleFailOauthFlow = (): void => {
    clearCaptureTimeout();
    setIsProcessing(false);
    ToastService.showError(translate('TEXT_THIS_SIGN_IN_METHOD_IS_UNAVAILABLE'));
    appStorageService.token.set(null);
    sessionService.clear();
    onClose();
  };

  // NOTE: iOS only for the headers. WKWebView can cancel a top-frame load and reload the same URL with
  // `source.headers`; Access pass uses cookies instead and does not set `serverHeaders`.
  const handleShouldStartLoadWithRequest = (request: ShouldStartLoadRequest): boolean => {
    if (pendingSignIn && isSsoSignInRedirect(request.url)) {
      handleSignInCode(request.url);

      return false;
    }

    if (Platform.OS !== 'ios' || !serverHeaders || !request.isTopFrame || request.url === 'about:blank') {
      return true;
    }

    if (getHost(request.url) !== apiHost) {
      return true;
    }

    if (request.url === webViewSource.uri && webViewSource.headers) {
      return true;
    }

    setWebViewSource({ uri: request.url, headers: serverHeaders });

    return false;
  };

  const handleNavigationStateChange = (state: WebViewNavigation): void => {
    const host = getHost(state.url);
    // Update the provider-page flag on every navigation event (loading included),
    // so the spinner is suppressed as soon as we leave our host for the IdP.
    // The Android blank page is not an IdP: the spinner stays up while the pass is written.
    setIsOnProviderPage(state.url !== 'about:blank' && host !== apiHost);

    // NOTE: Android only. Redirects after the IdP do not keep `source.headers`; reload via `redirect_url` on the
    // proxy page when the target is our API host.
    if (Platform.OS === 'android' && serverHeaders && host !== apiHost && state.url !== 'about:blank') {
      const redirectUrl = readRedirectUrlQueryParam(state.url);

      if (
        redirectUrl &&
        isOauthServerRedirectTarget(redirectUrl, apiUrl) &&
        redirectUrl !== androidProxyRedirectHandled.current
      ) {
        androidProxyRedirectHandled.current = redirectUrl;
        setWebViewSource({ uri: buildOauthServerUrl(apiUrl, redirectUrl), headers: serverHeaders });
      }
    }

    // NOTE: A fallback if a platform does not ask `onShouldStartLoadWithRequest` about the page's own navigation.
    if (pendingSignIn && isSsoSignInRedirect(state.url)) {
      webViewRef.current?.stopLoading();
      handleSignInCode(state.url);

      return;
    }

    if (state.loading || isTokenCaptured.current) {
      return;
    }

    const path = getPath(state.url);

    // Open WebUI ends the OAuth flow by redirecting to its own `/oauth/<provider>/callback`
    // and then to `/auth`, setting a JS-readable `token` cookie along the way. We detect
    // that return by path, so it works whether the IdP is on a separate domain or the
    // same origin as Open WebUI.
    const isBackOnApp =
      host === apiHost && (path === `/oauth/${provider}/callback` || path === '/auth' || path === '/' || path === '');

    if (!isBackOnApp) {
      return;
    }

    // Backend signals OAuth failures by redirecting to `/auth?error=...`.
    if (/[?&]error=/.test(state.url)) {
      handleFailOauthFlow();

      return;
    }

    // NOTE: With a sign-in request the page itself finishes the sign-in, MFA included, and hands over a code.
    if (pendingSignIn) {
      return;
    }

    if (isMfaOrPendingApprovalUrl(state.url)) {
      clearCaptureTimeout();
      setIsProcessing(false);

      return;
    }

    setIsProcessing(true);
    webViewRef.current?.injectJavaScript(tokenCaptureScript);

    clearCaptureTimeout();
    captureTokenTimeout.current = setTimeout(() => {
      if (!isTokenCaptured.current) {
        handleFailOauthFlow();
      }
    }, TOKEN_CAPTURE_TIMEOUT);
  };

  const handleToken = async (token: string): Promise<void> => {
    try {
      setIsProcessing(true);
      appStorageService.token.set(token);
      // We need to validate the token by calling getProfile.
      await authService.getProfile();
      setIsProcessing(false);
      onGetToken(token);
    } catch {
      handleFailOauthFlow();
    }
  };

  const handleSignInCode = async (redirectUrl: string): Promise<void> => {
    if (!pendingSignIn || isTokenCaptured.current) {
      return;
    }

    isTokenCaptured.current = true;

    try {
      setIsProcessing(true);
      await handleToken(await exchangeSsoSignInCode({ pendingSignIn, redirectUrl }));
    } catch {
      handleFailOauthFlow();
    }
  };

  const handleMessage = (event: WebViewMessageEvent): void => {
    const payload = JSON.parse(event.nativeEvent.data);

    if (payload?.type === WebViewMessageType.MFA && !isTokenCaptured.current) {
      isTokenCaptured.current = true;
      clearCaptureTimeout();
      onMfaChallenge(plainToInstance(MfaChallenge, payload.challenge as object));

      return;
    }

    if (payload?.type === WebViewMessageType.MFA_ERROR) {
      handleFailOauthFlow();

      return;
    }

    if (payload?.type === WebViewMessageType.TOKEN && payload.token && !isTokenCaptured.current) {
      isTokenCaptured.current = true;
      clearCaptureTimeout();
      handleToken(payload.token);
    }
  };

  const handleLoadEnd = async (): Promise<void> => {
    setIsPageLoading(false);
    await writeAndroidPass();
  };

  useEffect(() => {
    if (!isAndroidPassSet || !startsOnAndroidBlankPage) {
      return;
    }

    setWebViewSource(buildWebViewSource(loginUrl, serverHeaders));
  }, [customHeaders, isAndroidPassSet, loginUrl, startsOnAndroidBlankPage]);

  useEffect(() => {
    if (isVisible) {
      isTokenCaptured.current = false;
      androidProxyRedirectHandled.current = null;
      setIsPageLoading(true);
      setIsProcessing(false);
      setIsOnProviderPage(false);
      setWebViewSource(buildWebViewSource(startsOnAndroidBlankPage ? 'about:blank' : loginUrl, serverHeaders));
    }

    return clearCaptureTimeout;
  }, [customHeaders, isVisible, loginUrl, startsOnAndroidBlankPage]);

  return (
    <FullScreenModal isVisible={isVisible}>
      <AppSafeAreaView edges={['top']} className='flex-1 bg-background-primary'>
        <View className='flex-row justify-end px-16 py-12'>
          <AppPressable onPress={onClose} hitSlop={12}>
            <AppText>{translate('BUTTON_CLOSE')}</AppText>
          </AppPressable>
        </View>
        <View className='h-full'>
          {((isPageLoading && !isOnProviderPage) || isProcessing) && <AppSpinner size='large' isFullScreen />}
          {isVisible && isWebViewReady && (
            <WebView
              ref={webViewRef}
              source={webViewSource}
              injectedJavaScriptBeforeContentLoaded={
                pendingSignIn ? buildSignInPageScaleScript(apiHost) : mfaChallengeCaptureScript
              }
              userAgent={mobileUserAgent}
              incognito
              sharedCookiesEnabled={Platform.OS === 'ios' && !!accessPassValue}
              thirdPartyCookiesEnabled
              javaScriptEnabled
              domStorageEnabled
              style={commonStyle.fullFlex}
              onMessage={handleMessage}
              // NOTE: Android also fires this for a page changing its own address without a load (Open WebUI moves to
              // the SSO approval page this way); `loading` is false then and no `onLoadEnd` follows. iOS fires it
              // before the load starts, while `loading` still describes the previous page.
              onLoadStart={(event) => setIsPageLoading(Platform.OS === 'ios' || event.nativeEvent.loading)}
              onLoadEnd={handleLoadEnd}
              onNavigationStateChange={handleNavigationStateChange}
              onShouldStartLoadWithRequest={
                serverHeaders || pendingSignIn ? handleShouldStartLoadWithRequest : undefined
              }
            />
          )}
        </View>
      </AppSafeAreaView>
    </FullScreenModal>
  );
}
