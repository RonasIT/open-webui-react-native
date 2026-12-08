import { ElicitationField, ElicitationValue } from '../../types';

// NOTE: A field with no value (nothing chosen) is left out: the server reads a missing key as "not answered".
export function buildElicitationContent(
  fields: Array<ElicitationField>,
  values: Array<ElicitationValue | undefined>,
): Record<string, ElicitationValue> {
  return Object.fromEntries(
    fields.flatMap((field, index) => (values[index] === undefined ? [] : [[field.key, values[index]]])),
  );
}
