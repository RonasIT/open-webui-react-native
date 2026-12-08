import { plainToInstance } from 'class-transformer';
import {
  ChatEventBase,
  ElicitationMode,
  ElicitationRequestData,
} from '@open-webui-react-native/shared/data-access/websocket';
import { enqueueElicitation } from '../../elicitation';
import { ElicitationAck } from '../../types';
import { parseElicitationFields } from '../elicitation';

export function handleElicitationRequestEvent(socketResponse: ChatEventBase, ack?: ElicitationAck): void {
  // NOTE: Without the acknowledgement function the backend is not waiting for an answer.
  if (!ack) {
    return;
  }

  const { chatId, messageId } = socketResponse;
  const data = plainToInstance(ElicitationRequestData, socketResponse.data.data);
  const mode = data.mode === ElicitationMode.URL ? ElicitationMode.URL : ElicitationMode.FORM;

  enqueueElicitation(
    {
      interactionId: data.interactionId,
      chatId,
      messageId,
      mode,
      message: data.message,
      serverName: data.serverName,
      fields: mode === ElicitationMode.FORM ? parseElicitationFields(data.requestedSchema) : undefined,
      url: data.url,
    },
    ack,
  );
}
