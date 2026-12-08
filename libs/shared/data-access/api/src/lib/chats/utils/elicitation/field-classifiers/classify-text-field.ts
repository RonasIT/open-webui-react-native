import { ElicitationFieldKind, ElicitationTextFormat } from '../../../enums';
import { ElicitationFieldClassifier } from '../../../types';
import { getFiniteNumber } from './get-finite-number';

const optionKeys = ['enum', 'oneOf', 'anyOf'];

export const classifyTextField: ElicitationFieldClassifier = (base, property) => {
  // NOTE: A string with options is a choice, which another classifier takes.
  if (property.type !== 'string' || optionKeys.some((key) => property[key] !== undefined)) {
    return undefined;
  }

  return {
    ...base,
    kind: ElicitationFieldKind.TEXT,
    defaultValue: typeof property.default === 'string' ? property.default : '',
    format: Object.values(ElicitationTextFormat).find((format) => format === property.format),
    minLength: getFiniteNumber(property.minLength),
    maxLength: getFiniteNumber(property.maxLength),
  };
};
