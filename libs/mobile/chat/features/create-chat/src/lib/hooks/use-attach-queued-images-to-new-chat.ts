import { useSelector } from '@legendapp/state/react';
import { useNetInfo } from '@react-native-community/netinfo';
import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { useIsFocused } from 'expo-router';
import { useEffect, useEffectEvent } from 'react';
import { copyAndCompressImage } from '@open-webui-react-native/mobile/chat/features/form-chat-input';
import {
  attachingSharesCountState$,
  clearAttachedSharedImages,
  pendingSharedImagesState$,
} from '@open-webui-react-native/mobile/shared/features/use-attached-files';
import { authApi } from '@open-webui-react-native/shared/data-access/api';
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
  const { mutateAsync: checkSession } = authApi.useCheckSession();
  const { isConnected } = useNetInfo();
  const pendingSharedImages = useSelector(pendingSharedImagesState$);
  const attachingSharesCount = useSelector(attachingSharesCountState$);

  const attachSharedImages = useEffectEvent(async (isCancelled: () => boolean): Promise<void> => {
    const showUploadError = (): void => ToastService.showError(translate('TEXT_IMAGE_UPLOAD_FAILED'));

    attachingSharesCountState$.set((count) => count + 1);

    // NOTE: New chat opens from the cache before the server has answered. The photos leave the queue only once the
    // session is confirmed, so an expired one keeps them for the next sign-in.
    const isSessionActive = appState$.isOfflineMode.get() || (await checkSession());

    if (isSessionActive && !isCancelled()) {
      const sharedImageUris = pendingSharedImagesState$.get().flatMap((uri) => (uri ? [uri] : []));
      pendingSharedImagesState$.set([]);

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
    }

    attachingSharesCountState$.set((count) => count - 1);

    if (attachingSharesCountState$.get() === 0 && pendingSharedImagesState$.get().length === 0) {
      clearAttachedSharedImages();
    }
  });

  useEffect(() => {
    // NOTE: Two new chats can be in the stack: only the visible one takes the photos.
    // `isConnected` is `null` until the network state is known: wait for it before uploading.
    if (!isFocused || pendingSharedImages.length === 0 || isConnected === null) {
      return;
    }

    // NOTE: Without the cancel, a new chat closed during the session check would still take the photos.
    let isCancelled = false;
    void attachSharedImages(() => isCancelled);

    return () => {
      isCancelled = true;
    };
  }, [pendingSharedImages, isFocused, isConnected]);

  return { isAttachingSharedImages: attachingSharesCount > 0 };
}
