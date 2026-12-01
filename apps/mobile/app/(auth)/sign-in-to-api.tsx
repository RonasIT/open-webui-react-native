import { useSelector } from '@legendapp/state/react';
import { SignInToApi } from '@open-webui-react-native/mobile/auth/features/sign-in-to-api';
import { NoConnectionBanner } from '@open-webui-react-native/mobile/shared/ui/no-connection-banner';
import { ScreenWrapper } from '@open-webui-react-native/mobile/shared/ui/screen-wrapper';
import { appState$ } from '@open-webui-react-native/shared/data-access/app-state';
import { ReactElement } from 'react';

export default function SignInToApiScreen(): ReactElement {
  const isOfflineMode = useSelector(appState$.isOfflineMode);

  return (
    <ScreenWrapper isKeyboardAvoiding safeAreaProps={{ edges: ['top'] }}>
      <NoConnectionBanner isVisible={isOfflineMode} />
      <SignInToApi />
    </ScreenWrapper>
  );
}
