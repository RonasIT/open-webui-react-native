import { ElicitationField, ElicitationValue } from '../../types';

// NOTE: Indexed like the fields, not keyed by the server's property names: a name with a dot would be
// read by React Hook Form as a path into a nested object.
export function getElicitationDefaultValues(fields: Array<ElicitationField>): Array<ElicitationValue | undefined> {
  return fields.map((field) => field.defaultValue);
}
