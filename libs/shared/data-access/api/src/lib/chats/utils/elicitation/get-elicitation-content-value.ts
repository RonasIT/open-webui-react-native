import { ElicitationFieldKind } from '../../enums';
import { ElicitationContentValue, ElicitationField, ElicitationValue } from '../../types';
import { parseElicitationNumber } from './parse-elicitation-number';

// NOTE: `undefined` is an empty field: nothing chosen or nothing typed. The answer leaves an empty
// field out; a number that does not parse never gets here, the form does not submit with it.
export function getElicitationContentValue(
  field: ElicitationField,
  value: ElicitationValue | undefined,
): ElicitationContentValue | undefined {
  const text = typeof value === 'string' ? value : '';

  switch (field.kind) {
    case ElicitationFieldKind.BOOLEAN:
      return Boolean(value);
    case ElicitationFieldKind.CHOICE:
      return Array.isArray(value) ? (value.length ? value : undefined) : text || undefined;
    case ElicitationFieldKind.TEXT:
      return text || undefined;
    case ElicitationFieldKind.NUMBER:
      return parseElicitationNumber(text, field.isInteger);
  }
}
