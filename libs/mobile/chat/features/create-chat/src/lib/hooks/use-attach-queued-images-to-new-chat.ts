import { useSelector } from '@legendapp/state/react';
import { useNetInfo } from '@react-native-community/netinfo';
import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { useIsFocused } from 'expo-router';
import { useEffect } from 'react';
import { prepareOriginalImage } from '@open-webui-react-native/mobile/chat/features/form-chat-input';
import {
  attachingSharesCountState$,
  clearIncomingSharedImages,
  pendingSharedImagesState$,
} from '@open-webui-react-native/mobile/shared/features/use-attached-files';
import { appState$ } from '@open-webui-react-native/shared/data-access/app-state';
import { PickedImageData } from '@open-webui-react-native/shared/data-access/common';
import { showOfflineToast } from '@open-webui-react-native/shared/features/network';
import { ToastService } from '@open-webui-react-native/shared/utils/toast-service';

// NOTE: Runs on the new chat screen. Takes the photos `useQueueSharedImages` queued, prepares them
// and attaches them to the composer. Nothing is sent until the person presses send.
export function useAttachQueuedImagesToNewChat(handleImageUploaded: (image: PickedImageData) => Promise<void>): {
  isAttachingSharedImages: boolean;
} {
  const translate = useTranslation('SHARED.USE_ATTACHED_FILES');
  const isFocused = useIsFocused();
  const { isConnected } = useNetInfo();
  const pendingSharedImages = useSelector(pendingSharedImagesState$);
  const attachingSharesCount = useSelector(attachingSharesCountState$);

  // NOTE: A buried new chat (one under the chat it created) must not eat a share meant for the
  // new chat pushed on top, so only the focused composer attaches. Shared photos are prepared
  // and cleared together: clearing drops the copies the system keeps, and offline they are
  // dropped with the same toast as a pasted image, so reopening cannot attach them twice.
  useEffect(() => {
    // NOTE: NetInfo reports `null` until the first reading; treating that as online would upload a
    // cold-start share while the phone is already offline, then clear the files so a retry cannot attach them.
    if (!isFocused || pendingSharedImages.length === 0 || isConnected === null) {
      return;
    }

    // NOTE: Legend's selector types array items as `string | undefined`; the writer only stores URIs.
    const sharedImageUris = pendingSharedImages.flatMap((uri) => (uri ? [uri] : []));
    pendingSharedImagesState$.set([]);

    const attachSharedImages = async (): Promise<void> => {
      attachingSharesCountState$.set((count) => count + 1);

      if (appState$.isOfflineMode.get()) {
        showOfflineToast();
      } else {
        for (const uri of sharedImageUris) {
          try {
            await handleImageUploaded(await prepareOriginalImage(uri));
          } catch {
            ToastService.showError(translate('TEXT_IMAGE_UPLOAD_FAILED'));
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
