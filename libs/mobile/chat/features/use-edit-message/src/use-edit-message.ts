import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { FormValues } from '@open-webui-react-native/mobile/shared/utils/form';
import {
  chatApi,
  Chat,
  ChatResponse,
  createMessagesList,
  isTemporaryChatId,
  patchChatQueryData,
  prepareCompleteChatPayload,
  prepareUpdateMessageToSendPayload,
  prepareEditAssistantMessagePayload,
  prepareCopyEditedMessagePayload,
  prepareUpdateMessageInChatPayload,
  History,
} from '@open-webui-react-native/shared/data-access/api';
import { Role } from '@open-webui-react-native/shared/data-access/common';
import { socketService } from '@open-webui-react-native/shared/data-access/websocket';

interface UseEditMessageProps {
  chat?: ChatResponse;
  modelId?: string;
  terminalId?: string;
}

export interface EditMessageSchema {
  editMessageInputValue: string;
}

export const useEditMessage = ({ chat, modelId, terminalId }: UseEditMessageProps): typeof result => {
  const [editingMessageId, setEditingMessageId] = useState<string>();
  const socketSessionId = socketService.socketSessionId;

  const { control, handleSubmit, reset } = useForm<FormValues<EditMessageSchema>>({
    defaultValues: {
      editMessageInputValue: '',
    },
  });

  const { mutateAsync: updateChat, isPending: isChatUpdating } = chatApi.useUpdate();
  const { mutate: completeChat } = chatApi.useCompleteChat();

  const isAssistantMessage = (chatHistory: History, messageId: string): boolean => {
    const editedMessage = chatHistory.messages[messageId];

    return editedMessage.role === Role.ASSISTANT;
  };

  const patchTemporaryChat = (chatId: string, preparedChat: ChatResponse): void => {
    patchChatQueryData(chatId, { ...preparedChat, chat: new Chat(preparedChat.chat) });
  };

  const startEditing = (messageId: string, content: string): void => {
    setEditingMessageId(messageId);
    reset({ editMessageInputValue: content });
  };

  const cancelEditing = (): void => {
    setEditingMessageId(undefined);
    reset({ editMessageInputValue: '' });
  };

  const saveMessage = async (message: string): Promise<void> => {
    if (!chat?.chat || !editingMessageId) {
      return;
    }

    const chatHistory = chat.chat.history;

    const preparedChat: ChatResponse = isAssistantMessage(chatHistory, editingMessageId)
      ? prepareCopyEditedMessagePayload(chat, editingMessageId, message)
      : prepareUpdateMessageInChatPayload(chat, editingMessageId, message);

    // NOTE: Temporary chats are never persisted — apply the same cache patch onSuccess would have
    // done, skipping the PATCH /chats/{id} call that would otherwise fail against a synthetic id.
    if (isTemporaryChatId(chat.id)) {
      patchTemporaryChat(chat.id, preparedChat);
    } else {
      await updateChat(preparedChat);
    }

    cancelEditing();
  };

  const sendEditedMessage = async (message: string): Promise<void> => {
    if (!chat?.chat || !editingMessageId || !modelId) {
      return;
    }
    const chatHistory = chat.chat.history;
    const editedMessage = chatHistory.messages[editingMessageId];

    const preparedChat: ChatResponse = isAssistantMessage(chatHistory, editingMessageId)
      ? prepareEditAssistantMessagePayload(chat, editingMessageId, message)
      : prepareUpdateMessageToSendPayload(chat, message, modelId, editedMessage.parentId);

    const triggerCompletion = (data: ChatResponse): void => {
      if (editedMessage.role === Role.ASSISTANT) return;

      const completePayload = prepareCompleteChatPayload({
        chatId: data.id,
        messageId: preparedChat.chat!.history.currentId,
        messages: createMessagesList(preparedChat.chat!.history, preparedChat.chat!.history.currentId),
        sessionId: socketSessionId,
        model: modelId,
        terminalId,
      });

      completeChat(completePayload);
    };

    // NOTE: Temporary chats are never persisted — apply the same cache patch onSuccess would have
    // done, skipping the PATCH /chats/{id} call that would otherwise fail against a synthetic id.
    if (isTemporaryChatId(chat.id)) {
      patchTemporaryChat(chat.id, preparedChat);
      triggerCompletion(preparedChat);
    } else {
      await updateChat(preparedChat, { onSuccess: triggerCompletion });
    }

    cancelEditing();
  };

  const result = {
    editingMessageId,
    control,
    handleSubmit,
    startEditing,
    cancelEditing,
    saveMessage,
    sendEditedMessage,
    isChatUpdating,
  };

  return result;
};
