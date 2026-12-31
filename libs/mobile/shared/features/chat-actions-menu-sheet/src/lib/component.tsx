import { BottomSheetModal } from '@gorhom/bottom-sheet';
import { useSelector } from '@legendapp/state/react';
import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { compact, debounce, delay } from 'lodash-es';
import { ForwardedRef, Fragment, ReactElement, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { ShareChatModal } from '@open-webui-react-native/mobile/chat/features/share-chat-modal';
import {
  FolderSearchItem,
  useFolderSearchList,
} from '@open-webui-react-native/mobile/chat/utils/use-folder-search-list';
import {
  UpsertFolderSheet,
  UpsertFolderSheetMethods,
} from '@open-webui-react-native/mobile/folder/features/upsert-folder-sheet';
import { DownloadChatOptionsSheet } from '@open-webui-react-native/mobile/shared/features/download-chat-options-sheet';
import { useFoldersEnabled } from '@open-webui-react-native/mobile/shared/features/use-folders-enabled';
import {
  ActionButtonsModal,
  ActionButtonsModalMethods,
  ActionsBottomSheet,
  ActionsBottomSheetProps,
  ActionSheetItemProps,
  FullScreenSearchModal,
  FullScreenSearchModalMethods,
} from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import { useInitialNavigation } from '@open-webui-react-native/mobile/shared/utils/navigation';
import { alertService } from '@open-webui-react-native/shared/data-access/alert-service';
import {
  Chat,
  chatApi,
  ChatListItem,
  foldersApi,
  isTemporaryChatEnforced,
  MockFolderItemIds,
} from '@open-webui-react-native/shared/data-access/api';
import { appState$ } from '@open-webui-react-native/shared/data-access/app-state';
import { withOfflineGuard } from '@open-webui-react-native/shared/features/network';
import { ToastService } from '@open-webui-react-native/shared/utils/toast-service';
import { ChatAction } from './enums';

export type ChatActionsMenuSheetMethods = {
  present: (chat: ChatListItem, folderId?: string) => void;
};

export type ChatActionsMenuSheetRef = ForwardedRef<ChatActionsMenuSheetMethods>;
export interface ChatActionsMenuSheetProps extends Pick<ActionsBottomSheetProps, 'onClose'> {
  goToChat: (id: string) => void;
  ref?: ChatActionsMenuSheetRef;
  isInChat?: boolean;
}

export function ChatActionsMenuSheet({ goToChat, ref, isInChat }: ChatActionsMenuSheetProps): ReactElement {
  const translate = useTranslation('SHARED.CHAT_ACTIONS_MENU_SHEET');

  const actionsSheetRef = useRef<BottomSheetModal>(null);
  const renameModalRef = useRef<ActionButtonsModalMethods>(null);
  const shareChatModalRef = useRef<BottomSheetModal>(null);
  const downloadOptionsModalRef = useRef<BottomSheetModal>(null);
  const fullScreenSearchModalRef = useRef<FullScreenSearchModalMethods>(null);
  const upsertFolderSheetRef = useRef<UpsertFolderSheetMethods>(null);
  const { resetToChatsListScreen } = useInitialNavigation();
  const isOfflineMode = useSelector(appState$.isOfflineMode);

  const { mutateAsync: updateChat, isPending: isUpdating } = chatApi.useUpdate();
  const { mutateAsync: updateChatFolder } = chatApi.useUpdateChatFolder();
  const { mutateAsync: deleteChat, isPending: isDeleting } = chatApi.useDelete();
  const { mutateAsync: pinChat, isPending: isPinning } = chatApi.usePinChat();
  const { mutateAsync: cloneChat, isPending: isCloning } = chatApi.useCloneChat();
  const { mutateAsync: archiveChat, isPending: isArchiving } = chatApi.useArchiveChat();
  const { mutateAsync: unarchiveChat, isPending: isUnarchiving } = chatApi.useUnarchiveChat();
  const canUseFolders = useFoldersEnabled();
  const { data: folders } = foldersApi.useGetFolders({ enabled: canUseFolders });

  const [activeChat, setActiveChat] = useState<ChatListItem | null>(null);
  const [folderId, setFolderId] = useState<string | undefined>(undefined);

  const [isLoading, setIsLoading] = useState<boolean>(false);

  const present = withOfflineGuard((chat: ChatListItem, folderId?: string): void => {
    setActiveChat(chat);
    setFolderId(folderId);
    actionsSheetRef.current?.present();
  });

  const closeModals = (): void => {
    renameModalRef.current?.close();
    shareChatModalRef.current?.close();
    downloadOptionsModalRef.current?.close();
  };

  useImperativeHandle(
    ref,
    () => ({
      present,
    }),
    [present],
  );

  const chatId = activeChat?.id ?? '';
  const chatTitle = activeChat?.title ?? '';
  const { data: chatFullData } = chatApi.useGet(chatId, { enabled: !!chatId });

  const isArchived = chatFullData?.archived;
  const isPinned = chatFullData?.pinned;

  const openCreateFolderModal = withOfflineGuard((): void => {
    upsertFolderSheetRef.current?.present();
  });

  const { emptyFolders } = useFolderSearchList({
    noFolderText: translate('MOVE_CHAT_TO_FOLDER_MODAL.TEXT_NO_FOLDER'),
    createFolderText: translate('MOVE_CHAT_TO_FOLDER_MODAL.TEXT_CREATE_NEW_FOLDER'),
    onCreateFolderPress: openCreateFolderModal,
    canCreateFolder: canUseFolders,
  });

  const debouncedAction = useMemo(
    () =>
      debounce(
        async (action: ChatAction): Promise<void> => {
          setIsLoading(true);

          try {
            switch (action) {
              case ChatAction.MOVE_TO_FOLDER:
                await moveToFolderHandler();
                break;
              case ChatAction.PIN:
                await pinChatHandler();
                break;
              case ChatAction.RENAME:
                await openRenameModal();
                break;
              case ChatAction.CLONE:
                await cloneChatHandler();
                break;
              case ChatAction.ARCHIVE:
                await archiveChatHandler();
                break;
              case ChatAction.RESTORE:
                await restoreChatHandler();
                break;
              case ChatAction.DELETE:
                await onDeleteConfirm();
                break;
              case ChatAction.CLOSE:
                closeModals();
                break;
            }
          } finally {
            debouncedAction.cancel();
            delay(() => setIsLoading(false), 500);
          }
        },
        1000,
        { leading: true, trailing: false },
      ),
    [activeChat, folderId, isPinned],
  );

  // NOTE: The sheet opens online only, but the network may drop while it or its modals are open.
  const handleAction = withOfflineGuard(debouncedAction);

  const closeActionsModal = (): Promise<void> =>
    // Need to delay to ensure the actions modal is closed before opening the new modal
    new Promise((resolve) => {
      actionsSheetRef?.current?.close();
      setTimeout(() => resolve(), 600);
    });

  const openRenameModal = async (): Promise<void> => {
    await closeActionsModal();
    renameModalRef.current?.present(chatTitle);
  };

  const onRenameConfirm = withOfflineGuard(async (title: string): Promise<void> => {
    await updateChat({ id: chatId, chat: { title } as Chat });
    renameModalRef.current?.close();
  });

  const openDeleteAlert = async (): Promise<void> => {
    alertService.confirm({
      title: translate('TEXT_DELETE_CHAT'),
      message: translate('TEXT_THIS_WILL_DELETE', { name: chatTitle }),
      confirmButtonText: translate('TEXT_DELETE'),
      cancelButtonText: translate('TEXT_KEEP'),
      confirmButtonStyle: 'destructive',
      onConfirm: () => handleAction(ChatAction.DELETE),
    });
  };

  const onDeleteConfirm = async (): Promise<void> => {
    await deleteChat({ id: chatId, folderId });
    actionsSheetRef.current?.close();

    if (isInChat) {
      resetToChatsListScreen();
    }
  };

  const openShareChatModal = withOfflineGuard(async (): Promise<void> => {
    await closeActionsModal();
    shareChatModalRef.current?.present();
  });

  const moveToFolderHandler = async (): Promise<void> => {
    await closeActionsModal();
    fullScreenSearchModalRef.current?.present();
  };

  const pinChatHandler = async (): Promise<void> => {
    await pinChat({ id: chatId, isPinned: !isPinned });
    closeActionsModal();
  };

  const cloneChatHandler = async (): Promise<void> => {
    const res = await cloneChat({
      id: chatId,
      title: translate('TEXT_CLONE_OF', { title: chatTitle }),
    });
    closeActionsModal();

    if (res.id) {
      goToChat(res.id);
    }
  };

  const openDownloadOptionsModal = async (): Promise<void> => {
    await closeActionsModal();
    downloadOptionsModalRef.current?.present();
  };

  const archiveChatHandler = async (): Promise<void> => {
    await archiveChat({ id: chatId, folderId });
    closeActionsModal();
  };

  const restoreChatHandler = async (): Promise<void> => {
    await unarchiveChat(chatId);
    closeActionsModal();
  };

  const onFolderSelectedHandler = withOfflineGuard(async (id: string | null): Promise<void> => {
    await updateChatFolder({
      id: chatId,
      folderId: id === MockFolderItemIds.NO_FOLDER_ID ? null : id,
      oldFolderId: chatFullData?.folderId,
    });
    fullScreenSearchModalRef.current?.close();
    ToastService.showSuccess(translate('TEXT_CHAT_MOVED'));
  });

  const actions: Array<ActionSheetItemProps> = compact([
    canUseFolders && {
      title: translate('TEXT_MOVE_TO_FOLDER'),
      iconName: 'folderPlus',
      onPress: () => handleAction(ChatAction.MOVE_TO_FOLDER),
    },
    {
      title: isPinned ? translate('TEXT_UNPIN') : translate('TEXT_PIN'),
      iconName: isPinned ? 'unpin' : 'pin',
      isLoading: isPinning,
      onPress: () => handleAction(ChatAction.PIN),
    },
    { title: translate('TEXT_RENAME'), iconName: 'editPencil', onPress: () => handleAction(ChatAction.RENAME) },
    !isTemporaryChatEnforced() && {
      title: translate('TEXT_CLONE'),
      iconName: 'copy',
      isLoading: isCloning,
      onPress: () => handleAction(ChatAction.CLONE),
    },
    {
      title: isArchived ? translate('TEXT_RESTORE') : translate('TEXT_ARCHIVE'),
      iconName: isArchived ? 'unarchive' : 'archive',
      isLoading: isArchived ? isUnarchiving : isArchiving,
      onPress: () => handleAction(isArchived ? ChatAction.RESTORE : ChatAction.ARCHIVE),
    },
    { title: translate('TEXT_SHARE'), iconName: 'exportIcon', onPress: openShareChatModal },
    { title: translate('TEXT_DOWNLOAD'), iconName: 'download', onPress: withOfflineGuard(openDownloadOptionsModal) },
    {
      title: translate('TEXT_DELETE'),
      iconName: 'trashCan',
      isLoading: isDeleting,
      onPress: withOfflineGuard(openDeleteAlert),
      isDanger: true,
    },
  ]);

  return (
    <Fragment>
      <ActionsBottomSheet
        areActionsDisabled={isLoading}
        areActionsInactive={isOfflineMode}
        actions={actions}
        ref={actionsSheetRef}
      />
      <ActionButtonsModal
        ref={renameModalRef}
        onConfirm={onRenameConfirm}
        isConfirming={isUpdating}
        isConfirmInactive={isOfflineMode}
        title={translate('TEXT_RENAME_CHAT')}
        withInput
      />
      <ShareChatModal ref={shareChatModalRef} chatId={chatId} />
      <DownloadChatOptionsSheet ref={downloadOptionsModalRef} chatId={chatId} />
      <FullScreenSearchModal
        data={folders || []}
        unfilteredData={emptyFolders as Array<FolderSearchItem>}
        selectedItemId={folderId}
        ref={fullScreenSearchModalRef}
        onSelectItem={onFolderSelectedHandler}
        searchPlaceholder={translate('MOVE_CHAT_TO_FOLDER_MODAL.TEXT_SEARCH_FOLDER')}
        areItemsInactive={isOfflineMode}
        modalComponent={<UpsertFolderSheet ref={upsertFolderSheetRef} />}
      />
    </Fragment>
  );
}
