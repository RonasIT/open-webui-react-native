import { BottomSheetModal } from '@gorhom/bottom-sheet';
import { useSelector } from '@legendapp/state/react';
import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { Fragment, ReactElement, useRef } from 'react';
import { DownloadChatOptionsSheet } from '@open-webui-react-native/mobile/shared/features/download-chat-options-sheet';
import { ChatListRow, ChatListRowProps } from '@open-webui-react-native/mobile/shared/ui/chat-list-row';
import { ActionsBottomSheet, ActionSheetItemProps } from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import { alertService } from '@open-webui-react-native/shared/data-access/alert-service';
import { chatApi, ChatListItem } from '@open-webui-react-native/shared/data-access/api';
import { appState$ } from '@open-webui-react-native/shared/data-access/app-state';
import { withOfflineGuard } from '@open-webui-react-native/shared/features/network';

interface ArchivedChatItemProps extends Partial<ChatListRowProps> {
  onItemPress: (id: string) => void;
  item: ChatListItem;
}

export function ArchivedChatItem({ item, onItemPress, ...restProps }: ArchivedChatItemProps): ReactElement {
  const translate = useTranslation('CHAT.ARCHIVED_CHATS_LIST.CHAT_ITEM');

  const actionsSheetRef = useRef<BottomSheetModal>(null);
  const downloadOptionsModalRef = useRef<BottomSheetModal>(null);
  const isOfflineMode = useSelector(appState$.isOfflineMode);

  const { mutateAsync: deleteChat, isPending: isDeleting } = chatApi.useDelete();
  const { mutateAsync: unarchiveChat, isPending: isUnarchiving } = chatApi.useUnarchiveChat();

  const handlePress = (): void => onItemPress(item.id);
  const handleLongPress = (): void => actionsSheetRef.current?.present();

  const handleConfirmDeletePress = withOfflineGuard(async (): Promise<void> => {
    await deleteChat({ id: item.id });
    actionsSheetRef.current?.close();
  });

  const showDeleteChatAlert = (): void => {
    alertService.confirm({
      title: translate('TEXT_DELETE_CHAT'),
      message: translate('TEXT_THIS_WILL_DELETE', { name: item.title }),
      confirmButtonText: translate('TEXT_DELETE'),
      cancelButtonText: translate('TEXT_KEEP'),
      confirmButtonStyle: 'destructive',
      onConfirm: handleConfirmDeletePress,
    });
  };

  const handleUnarchiveChatPress = async (): Promise<void> => {
    await unarchiveChat(item.id);
    actionsSheetRef.current?.close();
  };

  const handleExportChatPress = (): void => downloadOptionsModalRef.current?.present();

  const actions: Array<ActionSheetItemProps> = [
    {
      title: translate('TEXT_RESTORE'),
      iconName: 'unarchive',
      onPress: withOfflineGuard(handleUnarchiveChatPress),
      isLoading: isUnarchiving,
    },
    {
      title: translate('TEXT_EXPORT'),
      iconName: 'exportIcon',
      onPress: withOfflineGuard(handleExportChatPress),
    },
    {
      title: translate('TEXT_DELETE'),
      iconName: 'trashCan',
      onPress: withOfflineGuard(showDeleteChatAlert),
      isDanger: true,
      isLoading: isDeleting,
    },
  ];

  return (
    <Fragment>
      <ChatListRow
        chatId={item.id}
        title={item.title}
        onPress={handlePress}
        onLongPress={handleLongPress}
        disabled={isUnarchiving}
        {...restProps}
      />
      <ActionsBottomSheet
        actions={actions}
        areActionsInactive={isOfflineMode}
        ref={actionsSheetRef} />
      <DownloadChatOptionsSheet ref={downloadOptionsModalRef} chatId={item.id} />
    </Fragment>
  );
}
