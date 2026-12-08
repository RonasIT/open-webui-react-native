import { ElicitationFieldKind } from '../../../enums';
import { ElicitationFieldClassifier } from '../../../types';
import { parseElicitationOptions } from '../parse-elicitation-options';

const getNumber = (value: unknown): number | undefined => (typeof value === 'number' ? value : undefined);

// NOTE: A property with no `type` but `enum` is not a choice: Open WebUI shows it as unsupported too.
export const classifyChoiceField: ElicitationFieldClassifier = (base, property) => {
  const isMultiple = property.type === 'array';

  if (!isMultiple && property.type !== 'string') {
    return undefined;
  }

  const options = parseElicitationOptions(isMultiple ? property.items : property);

  if (!options) {
    return undefined;
  }

  const isOption = (value: unknown): value is string => options.some((option) => option.value === value);
  const defaultValue = isMultiple
    ? Array.isArray(property.default)
      ? property.default.filter(isOption)
      : undefined
    : isOption(property.default)
      ? property.default
      : undefined;

  return {
    ...base,
    kind: ElicitationFieldKind.CHOICE,
    options,
    isMultiple,
    minItems: isMultiple ? getNumber(property.minItems) : undefined,
    maxItems: isMultiple ? getNumber(property.maxItems) : undefined,
    defaultValue,
  };
};
