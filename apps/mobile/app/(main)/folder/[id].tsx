import { useSelector } from '@legendapp/state/react';
import { ChatsList } from '@open-webui-react-native/mobile/folder/features/chats-list';
import { NoConnectionBanner } from '@open-webui-react-native/mobile/shared/ui/no-connection-banner';
import { AppHeader, AppScreen, IconButton, View } from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import { FolderScreenParams, navigationConfig } from '@open-webui-react-native/mobile/shared/utils/navigation';
import { AccessPermission, foldersApi } from '@open-webui-react-native/shared/data-access/api';
import { appState$ } from '@open-webui-react-native/shared/data-access/app-state';
import { withOfflineGuard } from '@open-webui-react-native/shared/features/network';
import { useNavigateOnce } from '@open-webui-react-native/shared/utils/navigation';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ReactElement } from 'react';

export default function FolderScreen(): ReactElement {
  const navigateOnce = useNavigateOnce();
  const { id, title }: FolderScreenParams = useLocalSearchParams();
  const router = useRouter();
  const isOfflineMode = useSelector(appState$.isOfflineMode);

  const { data: sharedFolders, isPending: isSharedFoldersPending } = foldersApi.useGetSharedFolders();

  const sharedFolder = sharedFolders?.find((folder) => folder.id === id);
  const canCreateChat =
    !isSharedFoldersPending && (!sharedFolder || sharedFolder.permission === AccessPermission.WRITE);

  const handleNewChatPress = withOfflineGuard((): void =>
    navigateOnce({
      pathname: `${navigationConfig.main.chat.index}/${navigationConfig.main.chat.create}`,
      params: { folderId: id },
    }),
  );

  const handleChatPress = (id: string): void => navigateOnce(navigationConfig.main.chat.view({ id }));

  return (
    <AppScreen
      noOutsideSpacing
      scrollDisabled
      header={
        <AppHeader
          title={title}
          onGoBack={router.back}
          titleClassName='max-w-[65%]'
          accessoryRight={
            canCreateChat ? (
              <IconButton
                className='p-0'
                iconName='plusInCircle'
                isInactive={isOfflineMode}
                onPress={handleNewChatPress}
              />
            ) : undefined
          }
        />
      }>
      {isOfflineMode && (
        // NOTE: The banner is absolute; the wrapper keeps its place so it does not cover the first chat.
        <View className='h-48'>
          <NoConnectionBanner isVisible />
        </View>
      )}
      <ChatsList folderId={id} onChatPress={handleChatPress} />
    </AppScreen>
  );
}
