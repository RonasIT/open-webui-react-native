import { ElicitationFieldKind, ElicitationTextFormat, ElicitationValueError } from '../../enums';
import {
  ElicitationChoiceField,
  ElicitationField,
  ElicitationNumberField,
  ElicitationTextField,
  ElicitationValue,
} from '../../types';
import { parseElicitationNumber } from './parse-elicitation-number';

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

// NOTE: The server checks `format: date` as `YYYY-MM-DD` that is a real day (no 2026-02-30); a date that fails
// there turns the answer into a cancel. `setUTCFullYear` keeps the years 0–99, which `Date.UTC` maps to 1900–1999.
const isDate = (text: string): boolean => {
  const match = DATE_PATTERN.exec(text);

  if (!match) {
    return false;
  }

  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(0);

  date.setUTCFullYear(year, month - 1, day);

  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
};

// NOTE: The server checks an email only for an `@`, so the app asks for no more than that.
const getTextFormatError = (field: ElicitationTextField, text: string): ElicitationValueError | undefined => {
  if (field.format === ElicitationTextFormat.EMAIL && !text.includes('@')) {
    return ElicitationValueError.INVALID_EMAIL;
  }

  return field.format === ElicitationTextFormat.DATE && !isDate(text) ? ElicitationValueError.INVALID_DATE : undefined;
};

const getChoiceError = (
  field: ElicitationChoiceField,
  value: ElicitationValue | undefined,
  missingError?: ElicitationValueError,
): ElicitationValueError | undefined => {
  if (!field.isMultiple) {
    return value ? undefined : missingError;
  }

  // NOTE: Like the web, an array nobody touched (`undefined`) is not counted against `minItems`.
  if (!Array.isArray(value) || (!value.length && missingError)) {
    return missingError;
  }

  if (value.length < (field.minItems ?? 0)) {
    return ElicitationValueError.TOO_FEW_CHOICES;
  }

  return value.length > (field.maxItems ?? Infinity) ? ElicitationValueError.TOO_MANY_CHOICES : undefined;
};

const getNumberError = (
  field: ElicitationNumberField,
  value: ElicitationValue | undefined,
  missingError?: ElicitationValueError,
): ElicitationValueError | undefined => {
  const text = typeof value === 'string' ? value : '';

  if (!text.trim()) {
    return missingError;
  }

  const number = parseElicitationNumber(text, field.isInteger);

  if (number === undefined) {
    return field.isInteger ? ElicitationValueError.NOT_A_WHOLE_NUMBER : ElicitationValueError.NOT_A_NUMBER;
  }

  if (number < (field.minimum ?? -Infinity)) {
    return ElicitationValueError.BELOW_MINIMUM;
  }

  return number > (field.maximum ?? Infinity) ? ElicitationValueError.ABOVE_MAXIMUM : undefined;
};

// NOTE: The one owner of what a valid value is, like the web where the limits and the email and date inputs
// stop the form from being sent: a required field must be filled, and a filled one must be within its limits
// and in its format. `undefined` is a valid value.
export function getElicitationValueError(
  field: ElicitationField,
  value: ElicitationValue | undefined,
): ElicitationValueError | undefined {
  const missingError = field.isRequired ? ElicitationValueError.REQUIRED : undefined;

  switch (field.kind) {
    case ElicitationFieldKind.BOOLEAN:
      return undefined;
    case ElicitationFieldKind.CHOICE:
      return getChoiceError(field, value, missingError);
    case ElicitationFieldKind.NUMBER:
      return getNumberError(field, value, missingError);

    case ElicitationFieldKind.TEXT: {
      const text = typeof value === 'string' ? value : '';

      if (!text) {
        return missingError;
      }

      // NOTE: Counted in characters like the server's JSON Schema check; `length` counts an emoji as two.
      if ([...text].length < (field.minLength ?? 0)) {
        return ElicitationValueError.TOO_SHORT;
      }

      return getTextFormatError(field, text);
    }
  }
}
