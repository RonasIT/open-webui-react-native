import { Observable, observable } from '@legendapp/state';
import { webSocketState$ } from '@open-webui-react-native/shared/data-access/websocket';
import { ElicitationAction } from '../enums';
import { ElicitationAck, ElicitationAnswer, PendingElicitation } from '../types';

interface ElicitationState {
  // NOTE: In the order the questions arrived: the first one of a message is the one its card shows.
  pending: Array<PendingElicitation>;
  openChatId?: string;
}

export const elicitationState$: Observable<ElicitationState> = observable<ElicitationState>({
  pending: [],
  openChatId: undefined,
});

// NOTE: The acks are kept outside the observable: Legend State treats a function inside an observable
// as a computed value or an updater, so a stored ack would not be returned as it was.
const acksByInteractionId = new Map<string, ElicitationAck>();

export function enqueueElicitation(elicitation: PendingElicitation, ack: ElicitationAck): void {
  acksByInteractionId.set(elicitation.interactionId, ack);
  elicitationState$.pending.push(elicitation);
}

export function getActiveElicitation(messageId: string): PendingElicitation | undefined {
  return elicitationState$.pending.get().find((elicitation) => elicitation.messageId === messageId);
}

// NOTE: Forgets a question without answering it, for a question the backend already closed.
export function dropElicitation(interactionId: string): void {
  acksByInteractionId.delete(interactionId);
  elicitationState$.pending.set((pending) =>
    pending.filter((elicitation) => elicitation.interactionId !== interactionId),
  );
}

// NOTE: Removing the ack before calling it makes the answer go out once, whatever calls this next.
export function answerElicitation(interactionId: string, answer: ElicitationAnswer): void {
  const ack = acksByInteractionId.get(interactionId);

  dropElicitation(interactionId);
  ack?.(answer);
}

function cancelElicitations(interactionIds: Array<string>): void {
  interactionIds.forEach((interactionId) => answerElicitation(interactionId, { action: ElicitationAction.CANCEL }));
}

export function cancelElicitationsForChat(chatId: string): void {
  cancelElicitations(
    elicitationState$.pending
      .peek()
      .filter((elicitation) => elicitation.chatId === chatId)
      .map(({ interactionId }) => interactionId),
  );
}

export function openElicitationChat(chatId: string): void {
  elicitationState$.openChatId.set(chatId);
}

// NOTE: Another chat may already be marked as the open one (a chat pushed over this one), so the mark
// is cleared only when it is still this chat's.
export function closeElicitationChat(chatId: string): void {
  cancelElicitationsForChat(chatId);

  if (elicitationState$.openChatId.peek() === chatId) {
    elicitationState$.openChatId.set(undefined);
  }
}

function dropAllElicitations(): void {
  acksByInteractionId.clear();
  elicitationState$.pending.set([]);
}

export function cancelAllElicitations(): void {
  cancelElicitations([...acksByInteractionId.keys()]);
}

// NOTE: A dropped socket takes the questions with it, so nothing is acknowledged: the map is empty
// from then on, which also keeps `cancelAllElicitations` from answering over a dead socket.
webSocketState$.isSocketConnected.onChange(({ value: isConnected }) => {
  if (!isConnected) {
    dropAllElicitations();
  }
});
