import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { elicitationState$ } from '@open-webui-react-native/shared/data-access/api';

// NOTE: Pushed screens keep the chat mounted, so this runs on focus, not on mount: the open chat is
// the one the person sees.
export function useRegisterOpenChat(chatId: string): void {
  useFocusEffect(
    useCallback(() => {
      elicitationState$.openChatId.set(chatId);
    }, [chatId]),
  );
}
