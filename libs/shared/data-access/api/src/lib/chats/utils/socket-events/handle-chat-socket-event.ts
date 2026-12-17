import { plainToInstance } from 'class-transformer';
import { ChatEventBase, ChatEventType } from '@open-webui-react-native/shared/data-access/websocket';
import { ElicitationAck } from '../../types';
import { handleChatCompletionEvent } from './handle-chat-completion-event';
import { handleChatFilesEvent } from './handle-chat-files-event';
import { handleChatMessageErrorEvent } from './handle-chat-message-error-event';
import { handleChatMessageFollowUpsEvent } from './handle-chat-message-follow-ups-event';
import { handleChatStatusEvent } from './handle-chat-status-event';
import { handleChatTitleEvent } from './handle-chat-title-event';
import { handleElicitationRequestEvent } from './handle-elicitation-request-event';
import { handleInteractionDoneEvent } from './handle-interaction-done-event';
import { handleResponseCompletionEvent } from './handle-response-completion-event';

export const handleChatSocketEvent = (socketResponse: ChatEventBase, ack?: ElicitationAck): void => {
  const response = plainToInstance(ChatEventBase, socketResponse);

  switch (socketResponse.data.type) {
    case ChatEventType.COMPLETION:
      handleChatCompletionEvent(response);
      break;
    case ChatEventType.RESPONSE_COMPLETION:
      handleResponseCompletionEvent(response);
      break;
    case ChatEventType.MESSAGE_ERROR:
      handleChatMessageErrorEvent(response);
      break;
    case ChatEventType.TITLE:
      handleChatTitleEvent(response);
      break;
    case ChatEventType.STATUS:
      handleChatStatusEvent(response);
      break;
    case ChatEventType.FILES:
    case ChatEventType.MESSAGE_FILES:
      handleChatFilesEvent(response);
      break;
    case ChatEventType.MESSAGE_FOLLOW_UPS:
      handleChatMessageFollowUpsEvent(response);
      break;
    case ChatEventType.ELICITATION_REQUEST:
      handleElicitationRequestEvent(response, ack);
      break;
    case ChatEventType.INTERACTION_DONE:
      handleInteractionDoneEvent(response);
      break;
  }
};
