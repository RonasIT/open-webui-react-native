import { router } from 'expo-router';
import { navigationConfig } from '../config';

const chatsListPath = `/${navigationConfig.main.chat.index}/${navigationConfig.main.chat.list}`;
const createChatPath = `/${navigationConfig.main.chat.index}/${navigationConfig.main.chat.create}`;

// NOTE: expo-router 58 no longer accepts a partial state in `reset`, so the stacks are built with router calls.
export const useInitialNavigation = (): { resetToCreateChatScreen: () => void; resetToChatsListScreen: () => void } => {
  const resetToCreateChatScreen = (): void => {
    router.replace(chatsListPath);
    router.push(createChatPath);
  };

  const resetToChatsListScreen = (): void => router.dismissTo(chatsListPath);

  return {
    resetToCreateChatScreen,
    resetToChatsListScreen,
  };
};
