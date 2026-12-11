import { plainToInstance } from 'class-transformer';
import { ChatEventBase, InteractionDoneData } from '@open-webui-react-native/shared/data-access/websocket';
import { dropElicitation } from '../../elicitation';

export function handleInteractionDoneEvent(socketResponse: ChatEventBase): void {
  dropElicitation(plainToInstance(InteractionDoneData, socketResponse.data.data).interactionId);
}
