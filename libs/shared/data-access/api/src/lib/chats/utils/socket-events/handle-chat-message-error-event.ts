import { plainToInstance } from 'class-transformer';
import { ChatEventBase, ChatMessageErrorData } from '@open-webui-react-native/shared/data-access/websocket';
import { finishMessageWithError, shouldIgnoreChatSocketEvent } from './finish-message-with-error';

// NOTE: A failed turn may precede a final `chat:completion`; finish it here.
export const handleChatMessageErrorEvent = (socketResponse: ChatEventBase): void => {
  const { chatId, messageId } = socketResponse;

  if (shouldIgnoreChatSocketEvent(chatId, messageId)) {
    return;
  }

  const socketData = plainToInstance(ChatMessageErrorData, socketResponse.data.data);

  finishMessageWithError(chatId, messageId, socketData.error);
};
