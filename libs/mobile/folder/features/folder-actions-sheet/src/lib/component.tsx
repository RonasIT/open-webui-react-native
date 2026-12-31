import { BottomSheetModal } from '@gorhom/bottom-sheet';
import { useSelector } from '@legendapp/state/react';
import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { ForwardedRef, ReactElement, useImperativeHandle, useRef, useState } from 'react';
import { fileSystemService } from '@open-webui-react-native/mobile/shared/data-access/file-system-service';
import { useFoldersEnabled } from '@open-webui-react-native/mobile/shared/features/use-folders-enabled';
import {
  ActionsBottomSheet,
  ActionsBottomSheetProps,
  ActionSheetItemProps,
} from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import { alertService } from '@open-webui-react-native/shared/data-access/alert-service';
import {
  ChatResponse,
  FolderListItem,
  foldersApi,
  foldersApiConfig,
  foldersService,
  isFeaturePermitted,
} from '@open-webui-react-native/shared/data-access/api';
import { appState$ } from '@open-webui-react-native/shared/data-access/app-state';
import { queryClient } from '@open-webui-react-native/shared/data-access/query-client';
import { withOfflineGuard } from '@open-webui-react-native/shared/features/network';

export type FolderActionsSheetMethods = {
  present: (folder: FolderListItem) => void;
};

export type FolderActionsSheetRef = ForwardedRef<FolderActionsSheetMethods>;

export interface FolderActionsSheetProps extends Pick<ActionsBottomSheetProps, 'onClose'> {
  onEditPress: (id: string) => void;
  onSharePress: (folder: FolderListItem) => void;
  ref?: FolderActionsSheetRef;
}

export function FolderActionsSheet({ onEditPress, onSharePress, ref }: FolderActionsSheetProps): ReactElement {
  const translate = useTranslation('FOLDER.FOLDER_ACTIONS_SHEET');
  const actionsSheetRef = useRef<BottomSheetModal>(null);

  const [folder, setFolder] = useState<FolderListItem | undefined>();
  const [isExportLoading, setIsExportLoading] = useState<boolean>(false);
  const isOfflineMode = useSelector(appState$.isOfflineMode);

  const canUseFolders = useFoldersEnabled();
  const { data: sharedFolders } = foldersApi.useGetSharedFolders({ enabled: canUseFolders });
  const { mutateAsync: deleteFolder, isPending: isDeleting } = foldersApi.useDeleteFolder();

  // NOTE: `useGetSharedFolders` drops the current user's own folders, so the list holds exactly the
  // ones owned by somebody else and a folder missing from it belongs to the current user. Sharing and
  // deleting are reserved for the folder's creator.
  const isOwner = !sharedFolders?.some((sharedFolder) => sharedFolder.id === folder?.id);
  // NOTE: On top of ownership an admin always may share, everyone else needs the `sharing.folders`
  // permission, which is off by default — same gate as the web client.
  const canShare = isOwner && isFeaturePermitted('sharing', 'folders', false);

  // NOTE: Open WebUI returns only the caller's own chats here, and a member cannot read the others' (401).
  const getFolderChats = async (id: string): Promise<Array<ChatResponse>> =>
    await queryClient.fetchQuery<Array<ChatResponse>>({
      queryKey: foldersApiConfig.getFolderChatsQueryKey(id),
      queryFn: () => foldersService.getFolderChats(id),
    });

  const present = (folder: FolderListItem): void => {
    setFolder(folder);
    actionsSheetRef.current?.present();
  };

  const closeActionsModal = (): Promise<void> =>
    // Need to delay to ensure the actions modal is closed before opening the new modal
    new Promise((resolve) => {
      actionsSheetRef?.current?.close();
      setTimeout(() => resolve(), 500);
    });

  useImperativeHandle(ref, () => {
    return {
      present,
    };
  }, []);

  const openDeleteAlert = async (): Promise<void> => {
    alertService.confirm({
      title: translate('TEXT_DELETE_FOLDER'),
      message: translate('TEXT_THIS_WILL_DELETE', { name: folder?.name }),
      confirmButtonText: translate('TEXT_DELETE'),
      cancelButtonText: translate('TEXT_KEEP'),
      confirmButtonStyle: 'destructive',
      onConfirm: onDeleteConfirm,
    });
  };

  const onDeleteConfirm = withOfflineGuard(async (): Promise<void> => {
    if (folder) {
      await deleteFolder(folder.id);
    }
    closeActionsModal();
  });

  const onChatsExport = async (): Promise<void> => {
    setIsExportLoading(true);

    if (folder) {
      const chats = await getFolderChats(folder.id);
      const jsonData = JSON.stringify(chats, null, 2);
      await fileSystemService.shareJsonFile(`folder-${folder.name}-export-${Date.now()}`, jsonData);
    }
    setIsExportLoading(false);
  };

  const onEditPressHandler = async (): Promise<void> => {
    await closeActionsModal();

    if (folder) {
      onEditPress(folder.id);
    }
  };

  const onSharePressHandler = async (): Promise<void> => {
    await closeActionsModal();

    if (folder) {
      onSharePress(folder);
    }
  };

  const deleteAction: ActionSheetItemProps = {
    title: translate('TEXT_DELETE'),
    iconName: 'trashCan',
    onPress: withOfflineGuard(openDeleteAlert),
    isLoading: isDeleting,
    isDanger: true,
  };

  const shareAction: ActionSheetItemProps = {
    title: translate('TEXT_SHARE'),
    iconName: 'users',
    onPress: withOfflineGuard(onSharePressHandler),
  };

  const actions: Array<ActionSheetItemProps> = [
    {
      title: translate('TEXT_EDIT'),
      iconName: 'editPencil',
      onPress: withOfflineGuard(onEditPressHandler),
    },
    ...(canShare ? [shareAction] : []),
    {
      title: translate('TEXT_EXPORT_MY_CHATS'),
      iconName: 'exportIcon',
      onPress: withOfflineGuard(onChatsExport),
      isLoading: isExportLoading,
    },
    ...(isOwner ? [deleteAction] : []),
  ];

  return <ActionsBottomSheet
    actions={actions}
    areActionsInactive={isOfflineMode}
    ref={actionsSheetRef} />;
}
