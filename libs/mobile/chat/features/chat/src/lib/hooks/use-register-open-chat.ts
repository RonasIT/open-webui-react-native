import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { closeElicitationChat, openElicitationChat } from '@open-webui-react-native/shared/data-access/api';

// NOTE: Pushed screens keep the chat mounted, so this runs on focus, not on mount: the open chat is
// the one the person sees. The cleanup runs on blur and on unmount, so a question the person can no
// longer see is cancelled.
export function useRegisterOpenChat(chatId: string): void {
  useFocusEffect(
    useCallback(() => {
      openElicitationChat(chatId);

      return () => closeElicitationChat(chatId);
    }, [chatId]),
  );
}
