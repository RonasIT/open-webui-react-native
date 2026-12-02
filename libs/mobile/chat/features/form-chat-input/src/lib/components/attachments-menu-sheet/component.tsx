import { BottomSheetModal } from '@gorhom/bottom-sheet';
import { useSelector } from '@legendapp/state/react';
import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { Fragment, ReactElement, useEffect, useRef } from 'react';
import {
  AttachKnowledgeSheet,
  AttachKnowledgeSheetMethods,
} from '@open-webui-react-native/mobile/chat/features/attach-knowledge-sheet';
import { fileSystemService } from '@open-webui-react-native/mobile/shared/data-access/file-system-service';
import {
  imagePickerService,
  ImagePickerSource,
} from '@open-webui-react-native/mobile/shared/data-access/image-picker-service';
import { ActionsBottomSheet, ActionSheetItemProps, IconButton } from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import { ChatListItem, filesApi, isFeaturePermitted, Knowledge } from '@open-webui-react-native/shared/data-access/api';
import { appState$ } from '@open-webui-react-native/shared/data-access/app-state';
import {
  AttachedChat,
  AttachedKnowledgeCollection,
  AttachedListItem,
  AttachmentStatus,
  FileData,
  FileType,
  PickedImageData,
} from '@open-webui-react-native/shared/data-access/common';
import { withOfflineGuard } from '@open-webui-react-native/shared/features/network';
import { getDocumentFormData } from '@open-webui-react-native/shared/utils/files';
import { ToastService } from '@open-webui-react-native/shared/utils/toast-service';
import { AttachWebpageSheet, AttachWebpageSheetMethods } from '../attach-webpage-sheet';
import { ReferenceChatsSheet, ReferenceChatsSheetMethods } from '../reference-chats-sheet';

export interface AttachmentsMenuSheetProps {
  disabled?: boolean;
  onItemAttached: (item: AttachedListItem) => void;
  onImageUploaded?: (image: PickedImageData) => void;
  isKnowledgeCollectionAttached: (id: string) => boolean;
  isKnowledgeFileAttached: (id: string) => boolean;
  chatId?: string;
  attachedChatIds: Array<string>;
}

export function AttachmentsMenuSheet({
  disabled,
  onItemAttached,
  onImageUploaded,
  isKnowledgeCollectionAttached,
  isKnowledgeFileAttached,
  chatId,
  attachedChatIds,
}: AttachmentsMenuSheetProps): ReactElement {
  const translate = useTranslation('CHAT.FORM_CHAT_INPUT.ATTACHMENTS_ACTIONS_POPUP');
  const modalRef = useRef<BottomSheetModal>(null);
  const attachKnowledgeSheetRef = useRef<AttachKnowledgeSheetMethods>(null);
  const referenceChatsSheetRef = useRef<ReferenceChatsSheetMethods>(null);
  const attachWebpageSheetRef = useRef<AttachWebpageSheetMethods>(null);
  const isFileUploadEnabled = isFeaturePermitted('chat', 'fileUpload', true);
  const isOfflineMode = useSelector(appState$.isOfflineMode);
  const {
    mutate: uploadFile,
    isPending: isFileUploading,
    isSuccess: isFileUploaded,
    data: file,
  } = filesApi.useUploadFile();

  const isWebUploadEnabled = isFeaturePermitted('chat', 'webUpload', true);

  const closeModal = (): void => modalRef.current?.close();

  // NOTE: Every item uploads or searches on the server, and the network may drop while the menu is open.
  const handlePickImage = withOfflineGuard(async (source: ImagePickerSource): Promise<void> => {
    const image = await imagePickerService.getImage(source, source !== ImagePickerSource.CAMERA);
    const assets = image?.assets?.filter((asset) => asset.base64);

    if (!assets?.length) {
      return;
    }

    closeModal();

    for (const asset of assets) {
      if (asset.base64) {
        onImageUploaded?.({ uri: asset.uri, base64: asset.base64, mimeType: asset.mimeType });
      }
    }
  });

  // TODO: Move into hook when attach to message will be implemented
  const handlePickFile = withOfflineGuard(async (): Promise<void> => {
    const { assets } = await fileSystemService.pickFile({ multiple: false });

    if (!assets) {
      return;
    }

    const file = assets?.[0];

    if (file.size === 0) {
      ToastService.showError(translate('TEXT_YOU_CANNOT_UPLOAD_EMPTY_FILE'));

      return;
    }

    if (file.mimeType && file.mimeType.startsWith('image/')) {
      closeModal();

      return onImageUploaded?.({ uri: file.uri, mimeType: file.mimeType, fileName: file.name });
    }

    uploadFile(getDocumentFormData(file));
  });

  const handleAttachKnowledgePress = withOfflineGuard((): void => {
    closeModal();
    attachKnowledgeSheetRef.current?.present();
  });

  const handleReferenceChatsPress = withOfflineGuard((): void => {
    closeModal();
    referenceChatsSheetRef.current?.present();
  });

  // NOTE: status is always PROCESSED here, mirroring the web client — a referenced chat has
  // no server-side processing step to wait on, unlike an uploaded file.
  const handleSelectChat = (chat: ChatListItem): void => {
    onItemAttached({
      kind: FileType.CHAT,
      chat: new AttachedChat({
        id: chat.id,
        type: FileType.CHAT,
        name: chat.title,
        status: AttachmentStatus.PROCESSED,
      }),
    });
  };

  const handleAttachWebpagePress = withOfflineGuard((): void => {
    closeModal();
    attachWebpageSheetRef.current?.present();
  });

  const handleSelectKnowledgeCollection = (knowledge: Knowledge): void => {
    onItemAttached({
      kind: FileType.COLLECTION,
      collection: new AttachedKnowledgeCollection({
        id: knowledge.id,
        type: FileType.COLLECTION,
        name: knowledge.name,
        description: knowledge.description,
        status: AttachmentStatus.PROCESSED,
      }),
    });
  };

  // NOTE: the file already carries everything needed (id, meta, collectionName) straight from
  // GET /knowledge/{id}/files — no need to reconstruct it, unlike the collection case below.
  const handleSelectKnowledgeFile = (_knowledge: Knowledge, file: FileData): void => {
    onItemAttached({ kind: FileType.FILE, file, isFromKnowledge: true });
  };

  const actions: Array<ActionSheetItemProps> = [
    {
      title: translate('TEXT_CAPTURE'),
      iconName: 'camera',
      onPress: () => handlePickImage(ImagePickerSource.CAMERA),
    },
    {
      title: translate('TEXT_CHOOSE_FROM_GALLERY'),
      iconName: 'gallery',
      onPress: () => handlePickImage(ImagePickerSource.GALLERY),
    },
    {
      title: translate('TEXT_UPLOAD_FILES'),
      iconName: 'uploadFile',
      onPress: handlePickFile,
      isLoading: isFileUploading,
    },
    ...(isWebUploadEnabled
      ? [
          {
            title: translate('TEXT_ATTACH_WEBPAGE'),
            iconName: 'link' as const,
            onPress: handleAttachWebpagePress,
          },
        ]
      : []),
    {
      title: translate('TEXT_ATTACH_KNOWLEDGE'),
      iconName: 'database',
      onPress: handleAttachKnowledgePress,
    },
    ...(isFileUploadEnabled
      ? [
          {
            title: translate('TEXT_REFERENCE_CHATS'),
            iconName: 'history' as const,
            onPress: handleReferenceChatsPress,
          },
        ]
      : []),
  ];

  const renderTrigger = ({ onPress }: { onPress: () => void }): ReactElement => (
    <IconButton
      disabled={disabled}
      isInactive={isOfflineMode}
      iconName='plus'
      onPress={withOfflineGuard(onPress)}
      className='p-0'
    />
  );

  useEffect(() => {
    if (isFileUploaded && file) {
      closeModal();
      onItemAttached({ kind: FileType.FILE, file });
    }
  }, [isFileUploaded]);

  return (
    <Fragment>
      <ActionsBottomSheet
        ref={modalRef}
        renderTrigger={renderTrigger}
        areActionsInactive={isOfflineMode}
        actions={actions}
      />
      <AttachKnowledgeSheet
        ref={attachKnowledgeSheetRef}
        isCollectionAttached={isKnowledgeCollectionAttached}
        isFileAttached={isKnowledgeFileAttached}
        onSelectCollection={handleSelectKnowledgeCollection}
        onSelectFile={handleSelectKnowledgeFile}
      />
      <ReferenceChatsSheet
        ref={referenceChatsSheetRef}
        chatId={chatId}
        attachedChatIds={attachedChatIds}
        onSelectChat={handleSelectChat}
      />
      <AttachWebpageSheet ref={attachWebpageSheetRef} onItemAttached={onItemAttached} />
    </Fragment>
  );
}
