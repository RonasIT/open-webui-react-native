import { ElicitationFieldKind } from '../../../enums';
import { ElicitationFieldClassifier } from '../../../types';

export const classifyBooleanField: ElicitationFieldClassifier = (base, property) =>
  property.type === 'boolean'
    ? { ...base, kind: ElicitationFieldKind.BOOLEAN, defaultValue: property.default === true }
    : undefined;
