import { cancelElicitationsForChat } from '../elicitation';
import { clearChatGenerationAttempt } from './chat-generation-attempts';

export const abandonChatGeneration = (chatId: string, messageId: string): void => {
  cancelElicitationsForChat(chatId);
  clearChatGenerationAttempt(chatId, messageId);
};
