import { ElicitationFieldKind, ElicitationValueError } from '../../enums';
import { ElicitationChoiceField, ElicitationField, ElicitationNumberField, ElicitationValue } from '../../types';
import { parseElicitationNumber } from './parse-elicitation-number';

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

  const isCountValid = value.length >= (field.minItems ?? 0) && value.length <= (field.maxItems ?? Infinity);

  return isCountValid ? undefined : ElicitationValueError.CHOICE_COUNT;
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
  const isNumberValid =
    number !== undefined && number >= (field.minimum ?? -Infinity) && number <= (field.maximum ?? Infinity);

  return isNumberValid ? undefined : ElicitationValueError.INVALID;
};

// NOTE: The one owner of what a valid value is, like the web where the limits are HTML attributes
// that stop the form from being sent: a required field must be filled, and a filled one must be within
// its limits. `undefined` is a valid value.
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

      return text.length >= (field.minLength ?? 0) ? undefined : ElicitationValueError.INVALID;
    }
  }
}
