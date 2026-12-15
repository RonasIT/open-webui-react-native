import { ElicitationContentValue, ElicitationField, ElicitationValue } from '../../types';
import { getElicitationContentValue } from './get-elicitation-content-value';

// NOTE: A field with no value (nothing chosen, nothing typed) is left out: the server reads a missing key as "not answered".
export function buildElicitationContent(
  fields: Array<ElicitationField>,
  values: Array<ElicitationValue | undefined>,
): Record<string, ElicitationContentValue> {
  return Object.fromEntries(
    fields.flatMap((field, index) => {
      const contentValue = getElicitationContentValue(field, values[index]);

      return contentValue === undefined ? [] : [[field.key, contentValue]];
    }),
  );
}
