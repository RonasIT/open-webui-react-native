import { Role } from '@open-webui-react-native/shared/data-access/common';
import { ChatResponse } from '../models';
import { restoreDetailsFromMarkers } from './details-edit-markers';
import { replaceOutputText } from './replace-output-text';

export function prepareEditAssistantMessagePayload(
  oldData: ChatResponse,
  messageId: string,
  newContent: string,
): ChatResponse {
  const history = oldData.chat.history;
  const messagesMap = { ...history.messages };

  const target = messagesMap[messageId];
  if (!target || target.role !== Role.ASSISTANT) return oldData;

  const content = restoreDetailsFromMarkers(newContent, target.content);
  const updatedMessage = {
    ...target,
    content,
    output: replaceOutputText(target.output, content),
    done: true,
  };

  messagesMap[messageId] = updatedMessage;

  // NOTE: Open WebUI 0.13.5+ returns the chat without the legacy `messages` list, only `history`.
  const updatedMessagesList = oldData.chat.messages?.map((m) => (m.id === messageId ? updatedMessage : m));

  const lastAssistantMessage =
    history.lastAssistantMessage?.id === messageId ? updatedMessage : history.lastAssistantMessage;

  return {
    ...oldData,
    chat: {
      ...oldData.chat,
      history: {
        ...history,
        messages: messagesMap,
        lastAssistantMessage,
      },
      messages: updatedMessagesList,
    },
  };
}
