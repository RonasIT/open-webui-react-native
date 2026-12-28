import { useSelector } from '@legendapp/state/react';
import { usePathname } from 'expo-router';
import { clearSharedPayloads, useIncomingShare } from 'expo-sharing';
import { useEffect } from 'react';
import { navigationConfig } from '@open-webui-react-native/mobile/shared/utils/navigation';
import { appState$ } from '@open-webui-react-native/shared/data-access/app-state';
import { authState$ } from '@open-webui-react-native/shared/data-access/auth';
import { pendingSharedImagesState$ } from './state';

const createChatPath = `/${navigationConfig.main.chat.index}/${navigationConfig.main.chat.create}`;
const chatPathPrefix = `/${navigationConfig.main.chat.index}/`;
const folderPathPrefix = `/${navigationConfig.main.folder.index}/`;
const settingsPath = `/${navigationConfig.main.settings}`;

// NOTE: iOS hides the app above 10 images (its activation rule); Android shows it for any count, so the extra photos are cut here.
const MAX_SHARED_IMAGES = 10;

// NOTE: CreateChat and logout sit outside this hook, so they cannot call the `clearSharedPayloads`
// that `useIncomingShare` returns. The native clear deletes the files but leaves the hook's last
// payload list in place; the next share of the same Android URI then looks unchanged and is skipped.
let clearIncomingShareFromHook: (() => void) | undefined;

export function clearIncomingSharedImages(): void {
  if (clearIncomingShareFromHook) {
    clearIncomingShareFromHook();

    return;
  }

  clearSharedPayloads();
}

interface UseQueueSharedImagesArgs {
  onOpenNewChat: () => void;
}

// NOTE: Runs at the app root. Puts the photos shared from another app into the queue and opens a new chat
// when the current screen cannot take them. It does not attach them: `useAttachQueuedImagesToNewChat` does.
export function useQueueSharedImages({ onOpenNewChat }: UseQueueSharedImagesArgs): void {
  const { resolvedSharedPayloads, clearSharedPayloads: clearIncomingShare } = useIncomingShare();
  const pendingSharedImages = useSelector(pendingSharedImagesState$);
  const isAuthenticated = useSelector(authState$.isAuthenticated);
  const isInitialLoadingFinished = useSelector(appState$.isInitialLoadingFinished);
  const pathname = usePathname();

  useEffect(() => {
    clearIncomingShareFromHook = clearIncomingShare;

    return () => {
      clearIncomingShareFromHook = undefined;
    };
  }, [clearIncomingShare]);

  // NOTE: Depends on the payloads alone: run again for anything else, it would queue the photos the composer
  // has already taken and not yet cleared, and they would attach twice.
  useEffect(() => {
    const imageUris = resolvedSharedPayloads
      .flatMap((payload) => (payload.contentType === 'image' && payload.contentUri ? [payload.contentUri] : []))
      .slice(0, MAX_SHARED_IMAGES);

    if (imageUris.length > 0) {
      pendingSharedImagesState$.set((pending) => [
        ...pending.filter((uri) => uri && !imageUris.includes(uri)),
        ...imageUris,
      ]);
    }
  }, [resolvedSharedPayloads]);

  // NOTE: Only these screens have no composer to take the photos and nothing else opening one: on `/` and
  // on the sign-in screens the app resets to a new chat itself, and the photos wait in the queue.
  useEffect(() => {
    const isScreenWithoutNewChat =
      (pathname.startsWith(chatPathPrefix) && pathname !== createChatPath) ||
      pathname.startsWith(folderPathPrefix) ||
      pathname === settingsPath;

    if (pendingSharedImages.length > 0 && isAuthenticated && isInitialLoadingFinished && isScreenWithoutNewChat) {
      onOpenNewChat();
    }
  }, [pendingSharedImages, isAuthenticated, isInitialLoadingFinished, pathname, onOpenNewChat]);
}
