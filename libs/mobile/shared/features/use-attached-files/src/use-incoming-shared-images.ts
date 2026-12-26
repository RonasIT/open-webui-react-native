import { useSelector } from '@legendapp/state/react';
import { usePathname, router } from 'expo-router';
import { useIncomingShare } from 'expo-sharing';
import { useEffect, useRef } from 'react';
import { navigationConfig } from '@open-webui-react-native/mobile/shared/utils/navigation';
import { appState$ } from '@open-webui-react-native/shared/data-access/app-state';
import { authState$ } from '@open-webui-react-native/shared/data-access/auth';
import { pendingSharedImagesState$ } from './state';

const createChatPath = `/${navigationConfig.main.chat.index}/${navigationConfig.main.chat.create}`;

// NOTE: iOS hides the app above 10 images (its activation rule); Android shows it for any count, so the extra photos are cut here.
const MAX_SHARED_IMAGES = 10;

// NOTE: One share must attach its photos once. The signature is forgotten when the payloads clear
// (the new-chat composer clears them after attaching), so sharing the same photo again later works.
export function useIncomingSharedImages(): void {
  const { resolvedSharedPayloads, isResolving } = useIncomingShare();
  const isAuthenticated = useSelector(authState$.isAuthenticated);
  const isInitialLoadingFinished = useSelector(appState$.isInitialLoadingFinished);
  const pathname = usePathname();
  const handledSignatureRef = useRef<string>('');
  const navigatedSignatureRef = useRef<string>('');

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

    // NOTE: Signed out, the photos wait for the new chat after sign-in. On `/` the index screen
    // is already resetting to a new chat, and on the new chat itself the composer reads the pending
    // list; pushing another one would stack a second empty chat.
    if (
      !isAuthenticated ||
      !isInitialLoadingFinished ||
      pathname === '/' ||
      pathname === createChatPath ||
      navigatedSignatureRef.current === signature
    ) {
      return;
    }

    navigatedSignatureRef.current = signature;
    router.push(createChatPath);
  }, [resolvedSharedPayloads, isResolving, isAuthenticated, isInitialLoadingFinished, pathname]);
}
