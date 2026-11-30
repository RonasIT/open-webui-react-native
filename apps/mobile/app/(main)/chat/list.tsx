import { useSelector } from '@legendapp/state/react';
import { ChatMenuList } from '@open-webui-react-native/mobile/chat/features/menu-list';
import {
  FolderActionsSheet,
  FolderActionsSheetMethods,
} from '@open-webui-react-native/mobile/folder/features/folder-actions-sheet';
import {
  ShareFolderSheet,
  ShareFolderSheetMethods,
} from '@open-webui-react-native/mobile/folder/features/share-folder-sheet';
import {
  UpsertFolderSheet,
  UpsertFolderSheetMethods,
} from '@open-webui-react-native/mobile/folder/features/upsert-folder-sheet';
import { useFoldersEnabled } from '@open-webui-react-native/mobile/shared/features/use-folders-enabled';
import { NoConnectionBanner } from '@open-webui-react-native/mobile/shared/ui/no-connection-banner';
import { ScreenWrapper } from '@open-webui-react-native/mobile/shared/ui/screen-wrapper';
import { AppHeader, AppPressable, Avatar, IconButton, View } from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import { navigationConfig } from '@open-webui-react-native/mobile/shared/utils/navigation';
import { authApi, FolderListItem, getServerImageSource } from '@open-webui-react-native/shared/data-access/api';
import { appState$ } from '@open-webui-react-native/shared/data-access/app-state';
import { withOfflineGuard } from '@open-webui-react-native/shared/features/network';
import { useNavigateOnce } from '@open-webui-react-native/shared/utils/navigation';
import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { router } from 'expo-router';
import { ReactElement, useRef } from 'react';

export default function ChatListScreen(): ReactElement {
  const navigateOnce = useNavigateOnce();
  const translate = useTranslation('APP.CHAT_LIST_SCREEN');
  const folderActionsSheetRef = useRef<FolderActionsSheetMethods>(null);
  const upsertFolderSheetRef = useRef<UpsertFolderSheetMethods>(null);
  const shareFolderSheetRef = useRef<ShareFolderSheetMethods>(null);
  const { data: profile } = authApi.useGetProfile();
  const canUseFolders = useFoldersEnabled();
  const isOfflineMode = useSelector(appState$.isOfflineMode);

  const handleChatPress = (id: string): void => navigateOnce(navigationConfig.main.chat.view({ id }));

  const handleNewChatPress = withOfflineGuard((): void =>
    navigateOnce(`${navigationConfig.main.chat.index}/${navigationConfig.main.chat.create}`),
  );

  const handleSettingsPress = (): void => navigateOnce(navigationConfig.main.settings);

  const handleFolderPress = (id: string, title: string): void =>
    router.navigate(navigationConfig.main.folder.view({ id, title }));

  const openFolderActions = (folder: FolderListItem): void => folderActionsSheetRef.current?.present(folder);

  const openEditFolderModal = (id: string): void => upsertFolderSheetRef.current?.present(id);

  const openShareFolderModal = (folder: FolderListItem): void => shareFolderSheetRef.current?.present(folder);

  const handleSearchPress = (): void =>
    navigateOnce(`${navigationConfig.main.chat.index}/${navigationConfig.main.chat.search}`);

  return (
    <ScreenWrapper safeAreaProps={{ edges: [] }} screenProps={{ noOutsideSpacing: true, scrollDisabled: true }}>
      <View className='flex-1 bg-background-primary ios:mt-safe'>
        <AppHeader
          className='mt-0'
          title={translate('TEXT_CHATS')}
          accessoryLeft={
            <AppPressable onPress={handleSettingsPress}>
              <Avatar
                source={profile?.profileImageUrl ? getServerImageSource(profile.profileImageUrl) : undefined}
                name={profile?.name}
              />
            </AppPressable>
          }
          accessoryRight={
            <View className='flex-row gap-12'>
              {canUseFolders && (
                <UpsertFolderSheet
                  renderTrigger={({ onPress }) => (
                    <IconButton
                      className='p-0'
                      iconName='folderPlus'
                      isInactive={isOfflineMode}
                      onPress={withOfflineGuard(onPress)}
                    />
                  )}
                />
              )}
              <IconButton
                className='p-0'
                iconName='plusInCircle'
                isInactive={isOfflineMode}
                onPress={handleNewChatPress}
              />
            </View>
          }
        />
        <View className='flex-1'>
          {isOfflineMode && (
            // NOTE: The banner is absolute; the wrapper keeps its place so it does not cover the search field.
            <View className='h-48'>
              <NoConnectionBanner isVisible />
            </View>
          )}
          <ChatMenuList
            onSearchPress={withOfflineGuard(handleSearchPress)}
            onChatPress={handleChatPress}
            onFolderPress={handleFolderPress}
            onFolderLongPress={openFolderActions}
          />
        </View>
        <FolderActionsSheet
          ref={folderActionsSheetRef}
          onEditPress={openEditFolderModal}
          onSharePress={openShareFolderModal}
        />
        <UpsertFolderSheet ref={upsertFolderSheetRef} />
        <ShareFolderSheet ref={shareFolderSheetRef} />
      </View>
    </ScreenWrapper>
  );
}
