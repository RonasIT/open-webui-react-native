import { ElicitationChoiceOption } from '../../types';

type RawRecord = Record<string, unknown>;

const isRecord = (value: unknown): value is RawRecord => typeof value === 'object' && value !== null;

const getOptionList = (schema: RawRecord): Array<{ value: unknown; label: unknown }> | undefined => {
  if (Array.isArray(schema.enum)) {
    const labels: Array<unknown> = Array.isArray(schema.enumNames) ? schema.enumNames : [];

    return schema.enum.map((value, index) => ({ value, label: labels[index] }));
  }

  const variants = Array.isArray(schema.oneOf) ? schema.oneOf : schema.anyOf;

  return Array.isArray(variants)
    ? variants.map((variant) => ({ value: variant?.const, label: variant?.title }))
    : undefined;
};

// NOTE: The row text is `enumNames[i]` or `title`, else the value. `undefined` when the schema has no
// options or an option is not a string: a choice the person cannot answer with a string is unsupported.
export function parseElicitationOptions(schema: unknown): Array<ElicitationChoiceOption> | undefined {
  const list = isRecord(schema) ? getOptionList(schema) : undefined;

  if (!list?.length) {
    return undefined;
  }

  const options: Array<ElicitationChoiceOption> = [];

  for (const { value, label } of list) {
    if (typeof value !== 'string') {
      return undefined;
    }

    options.push({ value, label: typeof label === 'string' && label ? label : value });
  }

  return options;
}
