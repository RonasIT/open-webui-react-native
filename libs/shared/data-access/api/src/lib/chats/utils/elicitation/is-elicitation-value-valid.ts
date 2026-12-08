import { ElicitationFieldKind } from '../../enums';
import { ElicitationField, ElicitationValue } from '../../types';
import { getElicitationContentValue } from './get-elicitation-content-value';

// NOTE: Like the web, where these limits are HTML attributes that stop the form from being sent: a
// required field must be filled, and a filled one must be within its limits.
export function isElicitationValueValid(field: ElicitationField, value: ElicitationValue | undefined): boolean {
  const contentValue = getElicitationContentValue(field, value);

  if (contentValue === undefined) {
    return !field.isRequired;
  }

  switch (field.kind) {
    case ElicitationFieldKind.TEXT:
      return String(contentValue).length >= (field.minLength ?? 0);
    case ElicitationFieldKind.NUMBER:
      return (
        Number(contentValue) >= (field.minimum ?? -Infinity) && Number(contentValue) <= (field.maximum ?? Infinity)
      );
    default:
      return true;
  }
}
