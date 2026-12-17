import * as Sentry from '@sentry/react-native';
import { Platform } from 'react-native';
import NitroCookies from 'react-native-nitro-cookies';

const accessPassCookieName = 'CF_Authorization';
// NOTE: On iOS a WebView keeps its cookies in the WebKit store, apart from the store app requests use.
const isWebKitStore = Platform.OS === 'ios';

class CookieService {
  // NOTE: Old versions mirrored the Open WebUI token into a `token` cookie. React Native's socket on iOS
  // joins jar cookies to our `Cookie` header with a comma, which hides the Access pass from Cloudflare.
  public async clearLegacyToken(serverUrl: string): Promise<void> {
    await this.clearByName(serverUrl, 'token', 'clearLegacyToken');
  }

  public async getAccessPass(serverUrl: string): Promise<string | undefined> {
    const cookies = await NitroCookies.get(serverUrl, isWebKitStore);

    return cookies[accessPassCookieName]?.value || undefined;
  }

  public async setAccessPass(serverUrl: string, value: string): Promise<void> {
    try {
      await NitroCookies.set(
        serverUrl,
        {
          name: accessPassCookieName,
          value,
          path: '/',
          secure: serverUrl.startsWith('https://'),
        },
        // NOTE: The native jar: the incognito WebView has an empty store of its own, and iOS copies
        // only this jar into it (`sharedCookiesEnabled`). Android has a single jar.
        false,
      );

      // NOTE: Android `CookieManager.setCookie` returns before a following page load can see the cookie.
      if (Platform.OS === 'android') {
        await NitroCookies.flush();
      }
    } catch (error) {
      Sentry.withScope((scope) => {
        scope.setTag('cookie.operation', 'setAccessPass');
        Sentry.captureException(error);
      });
    }
  }

  // NOTE: The app sends the pass as its own header. A copy left in a native store would be added to requests and break Access.
  public async clearAccessPass(serverUrl: string): Promise<void> {
    await this.clearByName(serverUrl, accessPassCookieName, 'clearAccessPass');
  }

  // NOTE: The whole jar: a sign-in WebView can leave any server cookie here, and iOS adds jar cookies to every
  // socket connect's Cookie header after a comma, which breaks the pass.
  public async clearNativeJar(): Promise<void> {
    try {
      await NitroCookies.clearAll();

      if (Platform.OS === 'android') {
        await NitroCookies.flush();
      }
    } catch (error) {
      Sentry.withScope((scope) => {
        scope.setTag('cookie.operation', 'clearNativeJar');
        Sentry.captureException(error);
      });
    }
  }

  // NOTE: Drops all a sign-in WebView left, the Cloudflare login session (`CF_Session`) included. On Android
  // the WebView and the app share one store; on iOS the WebKit store is separate and needs its own call.
  public async clearWebViewSession(): Promise<void> {
    try {
      await NitroCookies.clearAll();

      if (isWebKitStore) {
        await NitroCookies.clearAll(true);
      }
    } catch (error) {
      Sentry.withScope((scope) => {
        scope.setTag('cookie.operation', 'clearWebViewSession');
        Sentry.captureException(error);
      });
    }
  }

  public async clearAll(): Promise<void> {
    await NitroCookies.clearAll();
  }

  private async clearByName(serverUrl: string, name: string, operation: string): Promise<void> {
    try {
      await NitroCookies.clearByName(serverUrl, name);

      // NOTE: On Android that call expires a `Domain=<host>` cookie, which is not the one set without Domain.
      if (Platform.OS === 'android') {
        const secure = serverUrl.startsWith('https://') ? '; Secure' : '';

        await NitroCookies.setFromResponse(
          serverUrl,
          `${name}=; Path=/${secure}; Expires=Thu, 01 Jan 1970 00:00:00 GMT`,
        );
        await NitroCookies.flush();
      }

      if (isWebKitStore) {
        await NitroCookies.clearByName(serverUrl, name, true);
      }
    } catch (error) {
      Sentry.withScope((scope) => {
        scope.setTag('cookie.operation', operation);
        Sentry.captureException(error);
      });
    }
  }
}

export const cookieService = new CookieService();
