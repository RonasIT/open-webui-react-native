import { ElicitationMode } from '@open-webui-react-native/shared/data-access/websocket';
import { ElicitationAction, ElicitationFieldKind, ElicitationTextFormat } from '../enums';

export interface ElicitationFieldBase {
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
  isMultiple: boolean;
  minItems?: number;
  maxItems?: number;
  // NOTE: `undefined`, not an empty array, is a field nobody touched: the number of choices is not checked
  // for it, and it is left out of the answer.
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
  // NOTE: The text the person types, so an empty field can be told from a zero.
  defaultValue: string;
  isInteger: boolean;
  minimum?: number;
  maximum?: number;
}

export type ElicitationField =
  ElicitationBooleanField | ElicitationChoiceField | ElicitationTextField | ElicitationNumberField;

export type ElicitationValue = boolean | string | Array<string>;

export type ElicitationContentValue = boolean | string | number | Array<string>;

export type ElicitationFieldClassifier = (
  base: ElicitationFieldBase,
  property: Record<string, unknown>,
) => ElicitationField | undefined;

export interface ElicitationAnswer {
  action: ElicitationAction;
  content?: Record<string, ElicitationContentValue>;
}

export type ElicitationAck = (answer: ElicitationAnswer) => void;

// NOTE: Plain data only: the ack lives in a map beside the observable (see `elicitation/state.ts`).
export interface PendingElicitation {
  interactionId: string;
  chatId: string;
  messageId: string;
  mode: ElicitationMode;
  message: string;
  serverName: string;
  // NOTE: Form mode: the parsed fields; `undefined` (not an empty array, which is a form with nothing to fill
  // in) when the schema has a field the app cannot show.
  fields?: Array<ElicitationField>;
  url?: string;
}
