import { ElicitationMode } from '@open-webui-react-native/shared/data-access/websocket';
import { ElicitationAction, ElicitationFieldKind, ElicitationTextFormat } from '../enums';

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

export interface ElicitationChoiceOption {
  value: string;
  label: string;
}

export interface ElicitationChoiceField extends ElicitationFieldBase {
  kind: ElicitationFieldKind.CHOICE;
  options: Array<ElicitationChoiceOption>;
  // One choice (a string) or several (an array of strings).
  isMultiple: boolean;
  minItems?: number;
  maxItems?: number;
  // `undefined`: nothing is chosen until the person chooses, and the field is left out of the answer.
  defaultValue?: string | Array<string>;
}

export interface ElicitationTextField extends ElicitationFieldBase {
  kind: ElicitationFieldKind.TEXT;
  defaultValue: string;
  format?: ElicitationTextFormat;
  minLength?: number;
  maxLength?: number;
}

export interface ElicitationNumberField extends ElicitationFieldBase {
  kind: ElicitationFieldKind.NUMBER;
  // The text the person types, so an empty field can be told from a zero.
  defaultValue: string;
  isInteger: boolean;
  minimum?: number;
  maximum?: number;
}

export type ElicitationField =
  ElicitationBooleanField | ElicitationChoiceField | ElicitationTextField | ElicitationNumberField;

// What a field holds in the form: a switch is a boolean, a choice is a string (one) or an array of
// strings (several), a text or number field is the typed text.
export type ElicitationValue = boolean | string | Array<string>;

// What the server receives for a field.
export type ElicitationContentValue = boolean | string | number | Array<string>;

export type ElicitationFieldClassifier = (
  base: ElicitationFieldBase,
  property: Record<string, unknown>,
) => ElicitationField | undefined;

export interface ElicitationAnswer {
  action: ElicitationAction;
  content?: Record<string, ElicitationContentValue>;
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
