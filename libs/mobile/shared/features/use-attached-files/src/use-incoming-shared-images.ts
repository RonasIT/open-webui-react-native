import { useSelector } from '@legendapp/state/react';
import { usePathname } from 'expo-router';
import { clearSharedPayloads, useIncomingShare } from 'expo-sharing';
import { useEffect, useRef } from 'react';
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

interface UseIncomingSharedImagesArgs {
  onOpenNewChat: () => void;
}

// NOTE: One share must attach its photos once. The signature is forgotten when the payloads clear
// (the new-chat composer clears them after attaching), so sharing the same photo again later works.
export function useIncomingSharedImages({ onOpenNewChat }: UseIncomingSharedImagesArgs): void {
  const { resolvedSharedPayloads, isResolving, clearSharedPayloads: clearIncomingShare } = useIncomingShare();
  const isAuthenticated = useSelector(authState$.isAuthenticated);
  const isInitialLoadingFinished = useSelector(appState$.isInitialLoadingFinished);
  const pathname = usePathname();
  const handledSignatureRef = useRef<string>('');
  const navigatedSignatureRef = useRef<string>('');

  useEffect(() => {
    clearIncomingShareFromHook = clearIncomingShare;

    return () => {
      clearIncomingShareFromHook = undefined;
    };
  }, [clearIncomingShare]);

  useEffect(() => {
    if (resolvedSharedPayloads.length === 0) {
      handledSignatureRef.current = '';
      navigatedSignatureRef.current = '';

      return;
    }

    if (isResolving) {
      return;
    }

    const imageUris = resolvedSharedPayloads
      .flatMap((payload) => (payload.contentType === 'image' && payload.contentUri ? [payload.contentUri] : []))
      .slice(0, MAX_SHARED_IMAGES);

    if (imageUris.length === 0) {
      return;
    }

    const signature = imageUris.join('|');

    if (handledSignatureRef.current !== signature) {
      handledSignatureRef.current = signature;
      pendingSharedImagesState$.set((pending) => [
        ...pending.filter((uri) => uri && !imageUris.includes(uri)),
        ...imageUris,
      ]);
    }

    const isMainAppPath =
      pathname === createChatPath ||
      pathname.startsWith(chatPathPrefix) ||
      pathname.startsWith(folderPathPrefix) ||
      pathname === settingsPath;

    // NOTE: Signed out, the photos wait for the new chat after sign-in. On `/` the index screen
    // is already resetting to a new chat, and on the new chat itself the composer reads the pending
    // list; pushing another one would stack a second empty chat. Auth screens stay until sign-in
    // itself resets to a new chat.
    if (
      !isAuthenticated ||
      !isInitialLoadingFinished ||
      !isMainAppPath ||
      pathname === '/' ||
      pathname === createChatPath ||
      navigatedSignatureRef.current === signature
    ) {
      return;
    }

    navigatedSignatureRef.current = signature;
    onOpenNewChat();
  }, [resolvedSharedPayloads, isResolving, isAuthenticated, isInitialLoadingFinished, pathname, onOpenNewChat]);
}
