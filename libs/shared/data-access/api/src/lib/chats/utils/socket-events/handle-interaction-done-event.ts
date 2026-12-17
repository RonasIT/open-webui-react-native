import { plainToInstance } from 'class-transformer';
import { ChatEventBase, InteractionDoneData } from '@open-webui-react-native/shared/data-access/websocket';
import { forgetElicitation } from '../../elicitation';

export function handleInteractionDoneEvent(socketResponse: ChatEventBase): void {
  forgetElicitation(plainToInstance(InteractionDoneData, socketResponse.data.data).interactionId);
}
