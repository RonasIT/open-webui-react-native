import { CompleteChatRequest } from '../models';

const generationAttempts = new Map<string, CompleteChatRequest>();

const getAttemptKey = (chatId: string, messageId: string): string => JSON.stringify([chatId, messageId]);

export const startChatGenerationAttempt = (request: CompleteChatRequest): void => {
  generationAttempts.set(getAttemptKey(request.chatId, request.id), request);
};

export const isCurrentChatGenerationAttempt = (request: CompleteChatRequest): boolean =>
  generationAttempts.get(getAttemptKey(request.chatId, request.id)) === request;

export const finishCurrentChatGenerationAttempt = (request: CompleteChatRequest): void => {
  if (isCurrentChatGenerationAttempt(request)) {
    clearChatGenerationAttempt(request.chatId, request.id);
  }
};

export const clearChatGenerationAttempt = (chatId: string, messageId: string): void => {
  generationAttempts.delete(getAttemptKey(chatId, messageId));
};
