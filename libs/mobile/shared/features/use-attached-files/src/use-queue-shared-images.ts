import { useSelector } from '@legendapp/state/react';
import { usePathname } from 'expo-router';
import { clearSharedPayloads, getSharedPayloads, useIncomingShare } from 'expo-sharing';
import { isEqual, map } from 'lodash-es';
import { useEffect } from 'react';
import { navigationConfig } from '@open-webui-react-native/mobile/shared/utils/navigation';
import { appState$ } from '@open-webui-react-native/shared/data-access/app-state';
import { authState$ } from '@open-webui-react-native/shared/data-access/auth';
import { pendingSharedImagesState$ } from './state';

const createChatPath = `/${navigationConfig.main.chat.index}/${navigationConfig.main.chat.create}`;
const chatPathPrefix = `/${navigationConfig.main.chat.index}/`;
const folderPathPrefix = `/${navigationConfig.main.folder.index}/`;
const settingsPath = `/${navigationConfig.main.settings}`;

// NOTE: iOS does not offer the app for more than 10 images; Android does, so the extra ones are cut here.
const MAX_SHARED_IMAGES = 10;

// NOTE: The clear from `useIncomingShare` also resets the list the hook compares with. After the native
// clear alone, sharing the same photo again on Android looks unchanged and is skipped.
let clearIncomingShareFromHook: (() => void) | undefined;

let clearAttachedShareFromHook: (() => void) | undefined;

// NOTE: Clearing deletes the current share and every share's files. A share that has arrived but is not queued yet
// would be lost, so the clear is left to the pass that attaches it.
export function clearAttachedSharedImages(): void {
  clearAttachedShareFromHook?.();
}

// NOTE: Deletes every share, unread ones included: for sign-out.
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

// NOTE: Queues the photos shared from another app and opens a new chat, where
// `useAttachQueuedImagesToNewChat` attaches them.
export function useQueueSharedImages({ onOpenNewChat }: UseQueueSharedImagesArgs): void {
  const {
    sharedPayloads,
    resolvedSharedPayloads,
    isResolving,
    clearSharedPayloads: clearIncomingShare,
  } = useIncomingShare();
  const pendingSharedImages = useSelector(pendingSharedImagesState$);
  const isAuthenticated = useSelector(authState$.isAuthenticated);
  const isInitialLoadingFinished = useSelector(appState$.isInitialLoadingFinished);
  const pathname = usePathname();

  useEffect(() => {
    clearIncomingShareFromHook = clearIncomingShare;

    clearAttachedShareFromHook = () => {
      // NOTE: `getSharedPayloads` shows a share the hook has not read yet, `isResolving` one still being resolved.
      const isLatestShare = isEqual(map(getSharedPayloads(), 'value'), map(sharedPayloads, 'value'));

      if (!isResolving && isLatestShare) {
        clearIncomingShare();
      }
    };

    return () => {
      clearIncomingShareFromHook = undefined;
      clearAttachedShareFromHook = undefined;
    };
  }, [sharedPayloads, isResolving, clearIncomingShare]);

  // NOTE: Depends on the payloads alone: any other dependency would queue the same photos twice.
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

  // NOTE: Only these screens need it: from `/` and sign-in the app opens a new chat itself.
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
