import { ElicitationFieldKind } from '../../../enums';
import { ElicitationFieldClassifier } from '../../../types';
import { parseElicitationOptions } from '../parse-elicitation-options';
import { getFiniteNumber } from './get-finite-number';

const getDefaultValue = (
  defaultValue: unknown,
  isMultiple: boolean,
  isOption: (value: unknown) => value is string,
): string | Array<string> | undefined => {
  if (isMultiple) {
    return Array.isArray(defaultValue) ? defaultValue.filter(isOption) : undefined;
  }

  return isOption(defaultValue) ? defaultValue : undefined;
};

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

  return {
    ...base,
    kind: ElicitationFieldKind.CHOICE,
    options,
    isMultiple,
    minItems: isMultiple ? getFiniteNumber(property.minItems) : undefined,
    maxItems: isMultiple ? getFiniteNumber(property.maxItems) : undefined,
    defaultValue: getDefaultValue(property.default, isMultiple, isOption),
  };
};
