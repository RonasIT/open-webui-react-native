import { ElicitationMode } from '@open-webui-react-native/shared/data-access/websocket';
import { ElicitationAction, ElicitationFieldKind } from '../enums';

export interface ElicitationFieldBase {
  // The property name of the schema: the key of the field in the answer.
  key: string;
  title: string;
  description?: string;
  isRequired: boolean;
}

export interface ElicitationBooleanField extends ElicitationFieldBase {
  kind: ElicitationFieldKind.BOOLEAN;
  defaultValue: boolean;
}

export type ElicitationField = ElicitationBooleanField;

export type ElicitationValue = boolean;

export type ElicitationFieldClassifier = (
  base: ElicitationFieldBase,
  property: Record<string, unknown>,
) => ElicitationField | undefined;

export interface ElicitationAnswer {
  action: ElicitationAction;
  content?: Record<string, ElicitationValue>;
}

// The function socket.io hands to the listener as its last argument; calling it sends the answer back.
export type ElicitationAck = (answer: ElicitationAnswer) => void;

// Plain data only: the ack lives in a map beside the observable (see `elicitation/state.ts`).
export interface PendingElicitation {
  interactionId: string;
  chatId: string;
  messageId: string;
  mode: ElicitationMode;
  message: string;
  serverName: string;
  // Form mode: the parsed fields; `undefined` when the schema has a field the app cannot show.
  fields?: Array<ElicitationField>;
  // Url mode only.
  url?: string;
}
