import { CustomHeaders } from '@open-webui-react-native/mobile/auth/features/custom-headers';
import { CustomHeadersScreenParams } from '@open-webui-react-native/mobile/shared/utils/navigation';
import { router, useLocalSearchParams } from 'expo-router';
import { ReactElement } from 'react';

export default function CustomHeadersScreen(): ReactElement {
  const { serverUrl }: CustomHeadersScreenParams = useLocalSearchParams();

  return <CustomHeaders serverUrl={serverUrl} onGoBack={router.back} />;
}
