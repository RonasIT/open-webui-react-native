import { useSelector } from '@legendapp/state/react';
import { useNetInfo } from '@react-native-community/netinfo';
import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { useIsFocused } from 'expo-router';
import { useEffect } from 'react';
import { copyAndCompressImage } from '@open-webui-react-native/mobile/chat/features/form-chat-input';
import {
  attachingSharesCountState$,
  clearIncomingSharedImages,
  pendingSharedImagesState$,
} from '@open-webui-react-native/mobile/shared/features/use-attached-files';
import { appState$ } from '@open-webui-react-native/shared/data-access/app-state';
import { PickedImageData } from '@open-webui-react-native/shared/data-access/common';
import { showOfflineToast } from '@open-webui-react-native/shared/features/network';
import { ToastService } from '@open-webui-react-native/shared/utils/toast-service';

// NOTE: Takes the photos queued by `useQueueSharedImages` and attaches them to the new chat composer.
export function useAttachQueuedImagesToNewChat(handleImageUploaded: (image: PickedImageData) => Promise<void>): {
  isAttachingSharedImages: boolean;
} {
  const translate = useTranslation('SHARED.USE_ATTACHED_FILES');
  const isFocused = useIsFocused();
  const { isConnected } = useNetInfo();
  const pendingSharedImages = useSelector(pendingSharedImagesState$);
  const attachingSharesCount = useSelector(attachingSharesCountState$);

  useEffect(() => {
    // NOTE: Two new chats can be in the stack: only the visible one takes the photos.
    // `isConnected` is `null` until the network state is known: wait for it before uploading.
    if (!isFocused || pendingSharedImages.length === 0 || isConnected === null) {
      return;
    }

    const sharedImageUris = pendingSharedImages.flatMap((uri) => (uri ? [uri] : []));
    pendingSharedImagesState$.set([]);

    const showUploadError = (): void => ToastService.showError(translate('TEXT_IMAGE_UPLOAD_FAILED'));

    const attachSharedImages = async (): Promise<void> => {
      attachingSharesCountState$.set((count) => count + 1);

      if (appState$.isOfflineMode.get()) {
        showOfflineToast();
      } else {
        for (const uri of sharedImageUris) {
          try {
            const image = await copyAndCompressImage(uri);
            // NOTE: Not awaited: the composer is locked only until the copies are made, and an uploading photo
            // blocks sending by itself.
            handleImageUploaded(image).catch(showUploadError);
          } catch {
            showUploadError();
          }
        }
      }

      attachingSharesCountState$.set((count) => count - 1);

      if (attachingSharesCountState$.get() === 0 && pendingSharedImagesState$.get().length === 0) {
        clearIncomingSharedImages();
      }
    };

    void attachSharedImages();
  }, [pendingSharedImages, handleImageUploaded, isFocused, translate, isConnected]);

  return { isAttachingSharedImages: attachingSharesCount > 0 };
}
