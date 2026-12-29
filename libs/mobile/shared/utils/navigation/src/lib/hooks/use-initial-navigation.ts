import { router } from 'expo-router';
import { navigationConfig } from '../config';
import { takePendingChatId } from '../utils/chat-link';

const chatsListPath = `/${navigationConfig.main.chat.index}/${navigationConfig.main.chat.list}`;
const createChatPath = `/${navigationConfig.main.chat.index}/${navigationConfig.main.chat.create}`;

// NOTE: expo-router 58 no longer accepts a partial state in `reset`, so the stacks are built with router calls.
export const useInitialNavigation = (): { resetToInitialChatScreen: () => void; resetToChatsListScreen: () => void } => {
  const resetToInitialChatScreen = (): void => {
    const id = takePendingChatId();
    router.replace(chatsListPath);
    router.push(id ? navigationConfig.main.chat.view({ id }) : createChatPath);
  };

  const resetToChatsListScreen = (): void => router.dismissTo(chatsListPath);

  return {
    resetToInitialChatScreen,
    resetToChatsListScreen,
  };
};
