import { ElicitationField, ElicitationValue } from '../../types';

export function buildElicitationContent(
  fields: Array<ElicitationField>,
  values: Array<ElicitationValue>,
): Record<string, ElicitationValue> {
  return Object.fromEntries(fields.map((field, index) => [field.key, values[index]]));
}
