import { ElicitationField, ElicitationFieldBase } from '../../types';
import { elicitationFieldClassifiers } from './config';

type RawRecord = Record<string, unknown>;

const isRecord = (value: unknown): value is RawRecord => typeof value === 'object' && value !== null;

const getNonEmptyString = (value: unknown): string | undefined =>
  typeof value === 'string' && value ? value : undefined;

const classifyProperty = (base: ElicitationFieldBase, property: RawRecord): ElicitationField | undefined => {
  for (const classify of Object.values(elicitationFieldClassifiers)) {
    const field = classify(base, property);

    if (field) {
      return field;
    }
  }

  return undefined;
};

// NOTE: One field the app cannot show makes the whole form unsupported (`undefined`): answering a
// form with some of its fields missing would send the server a wrong picture of what the person chose.
export function parseElicitationFields(requestedSchema?: RawRecord): Array<ElicitationField> | undefined {
  const properties = requestedSchema?.properties;
  const requiredKeys = Array.isArray(requestedSchema?.required) ? requestedSchema.required : [];

  if (!isRecord(properties)) {
    return [];
  }

  const fields: Array<ElicitationField> = [];

  for (const [key, property] of Object.entries(properties)) {
    if (!isRecord(property)) {
      return undefined;
    }

    const field = classifyProperty(
      {
        key,
        title: getNonEmptyString(property.title) ?? key,
        description: getNonEmptyString(property.description),
        isRequired: requiredKeys.includes(key),
      },
      property,
    );

    if (!field) {
      return undefined;
    }

    fields.push(field);
  }

  return fields;
}
