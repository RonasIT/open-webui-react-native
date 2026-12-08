import { ElicitationFieldKind } from '../../enums';
import { ElicitationContentValue, ElicitationField, ElicitationValue } from '../../types';

// NOTE: A decimal pad types the decimal separator of the phone's language, a comma in some of them.
const parseNumber = (text: string, isInteger: boolean): number | undefined => {
  const trimmedText = text.trim().replace(',', '.');
  const number = trimmedText ? Number(trimmedText) : NaN;

  return Number.isFinite(number) && (!isInteger || Number.isInteger(number)) ? number : undefined;
};

// NOTE: `undefined` is an empty field: an unparseable number counts as empty, and the answer leaves an empty field out.
export function getElicitationContentValue(
  field: ElicitationField,
  value: ElicitationValue,
): ElicitationContentValue | undefined {
  const text = typeof value === 'string' ? value : '';

  switch (field.kind) {
    case ElicitationFieldKind.BOOLEAN:
      return Boolean(value);
    case ElicitationFieldKind.TEXT:
      return text || undefined;
    case ElicitationFieldKind.NUMBER:
      return parseNumber(text, field.isInteger);
  }
}
