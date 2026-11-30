import { observable, Observable } from '@legendapp/state';
import { getLocales } from 'expo-localization';
import { authState$ } from '@open-webui-react-native/shared/data-access/auth';
import { cookieService } from '@open-webui-react-native/shared/data-access/cookie';
import { appStorageService } from '@open-webui-react-native/shared/data-access/storage';
import { constants, getApiUrl, LanguageCode, MarkdownRenderer } from '@open-webui-react-native/shared/utils/config';
import { hapticFeedbackService } from '@open-webui-react-native/shared/utils/haptic-feedback-service';

const isSupportedLocale = (locale?: string | null): locale is LanguageCode =>
  Object.values(LanguageCode).includes(locale as LanguageCode);

const isSupportedMarkdownRenderer = (renderer?: string | null): renderer is MarkdownRenderer =>
  Object.values(MarkdownRenderer).includes(renderer as MarkdownRenderer);

const getInitialLocale = (): LanguageCode => {
  const storedLocale = appStorageService.locale.get();

  if (isSupportedLocale(storedLocale)) {
    return storedLocale;
  }

  const deviceLanguageCode = getLocales()[0]?.languageCode;

  return isSupportedLocale(deviceLanguageCode) ? deviceLanguageCode : constants.defaultLocale;
};

const getInitialMarkdownRenderer = (): MarkdownRenderer => {
  const storedRenderer = appStorageService.markdownRenderer.get();

  if (isSupportedMarkdownRenderer(storedRenderer)) {
    return storedRenderer;
  }

  return constants.defaultMarkdownRenderer;
};

const getInitialHapticFeedbackEnabled = (): boolean => {
  const storedValue = appStorageService.hapticFeedback.getBoolean();
  const isEnabled = storedValue ?? true;

  hapticFeedbackService.setEnabled(isEnabled);

  return isEnabled;
};

interface AppState {
  init: () => Promise<void>;
  isInitialLoadingFinished: boolean;
  setIsOfflineMode: (isConnected: boolean) => void;
  isOfflineMode: boolean;
  locale: LanguageCode;
  setLocale: (locale: LanguageCode) => void;
  markdownRenderer: MarkdownRenderer;
  setMarkdownRenderer: (renderer: MarkdownRenderer) => void;
  isHapticFeedbackEnabled: boolean;
  setHapticFeedbackEnabled: (isEnabled: boolean) => void;
}

export const appState$: Observable<AppState> = observable<AppState>({
  init: async () => {
    const token = appStorageService.token.get();

    // NOTE: Awaited so the socket, which starts once signed in, never takes the old cookie.
    await cookieService.clearLegacyToken(getApiUrl());

    const tokenExpiresAt = appStorageService.tokenExpiresAt.getNumber();

    // NOTE: An expired token is a 401 that already happened: the usual forced logout follows, with no request
    // and no Access sheet first. It keeps the Access pass, so the sign-in screen only asks for Open WebUI again.
    if (token && tokenExpiresAt && tokenExpiresAt * 1000 <= Date.now()) {
      authState$.logout();
      authState$.isUnauthorized.set(true);
    } else if (token) {
      authState$.isAuthenticated.set(true);
    }

    appState$.isInitialLoadingFinished.set(true);
  },
  setIsOfflineMode: (isOffline) => {
    appState$.isOfflineMode.set(isOffline);
  },
  setLocale: (locale) => {
    appStorageService.locale.set(locale);
    appState$.locale.set(locale);
  },
  setMarkdownRenderer: (renderer) => {
    appStorageService.markdownRenderer.set(renderer);
    appState$.markdownRenderer.set(renderer);
  },
  setHapticFeedbackEnabled: (isEnabled) => {
    appStorageService.hapticFeedback.set(isEnabled);
    hapticFeedbackService.setEnabled(isEnabled);
    appState$.isHapticFeedbackEnabled.set(isEnabled);
  },
  isInitialLoadingFinished: false,
  isOfflineMode: false,
  locale: getInitialLocale(),
  markdownRenderer: getInitialMarkdownRenderer(),
  isHapticFeedbackEnabled: getInitialHapticFeedbackEnabled(),
});
