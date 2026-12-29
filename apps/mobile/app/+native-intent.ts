import { redirectChatLink } from '@open-webui-react-native/mobile/shared/utils/navigation';
import { authState$ } from '@open-webui-react-native/shared/data-access/auth';

export function redirectSystemPath({ path, initial }: { path: string | null; initial: boolean }): string | null {
  return redirectChatLink(
    path,
    process.env.EXPO_PUBLIC_APP_SCHEME || 'openmobileui',
    initial,
    authState$.isAuthenticated.get(),
  );
}
