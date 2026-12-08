import { ElicitationContentValue, ElicitationField, ElicitationValue } from '../../types';
import { getElicitationContentValue } from './get-elicitation-content-value';

export function buildElicitationContent(
  fields: Array<ElicitationField>,
  values: Array<ElicitationValue>,
): Record<string, ElicitationContentValue> {
  return Object.fromEntries(
    fields.flatMap((field, index) => {
      const contentValue = getElicitationContentValue(field, values[index]);

      return contentValue === undefined ? [] : [[field.key, contentValue]];
    }),
  );
}
