import { ElicitationFieldKind } from '../../../enums';
import { ElicitationFieldClassifier } from '../../../types';
import { getFiniteNumber } from './get-finite-number';

export const classifyNumberField: ElicitationFieldClassifier = (base, property) => {
  if (property.type !== 'number' && property.type !== 'integer') {
    return undefined;
  }

  const defaultValue = getFiniteNumber(property.default);

  return {
    ...base,
    kind: ElicitationFieldKind.NUMBER,
    defaultValue: defaultValue === undefined ? '' : String(defaultValue),
    isInteger: property.type === 'integer',
    minimum: getFiniteNumber(property.minimum),
    maximum: getFiniteNumber(property.maximum),
  };
};
