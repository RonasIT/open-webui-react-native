import { ElicitationFieldKind } from '../../enums';
import { ElicitationFieldClassifier } from '../../types';
import { classifyBooleanField, classifyChoiceField, classifyNumberField, classifyTextField } from './field-classifiers';

// NOTE: The first classifier that takes a property wins, so each one must leave a property that
// belongs to another kind (a string with `enum` is a choice, not text) to that kind's classifier.
export const elicitationFieldClassifiers: Record<ElicitationFieldKind, ElicitationFieldClassifier> = {
  [ElicitationFieldKind.BOOLEAN]: classifyBooleanField,
  [ElicitationFieldKind.CHOICE]: classifyChoiceField,
  [ElicitationFieldKind.TEXT]: classifyTextField,
  [ElicitationFieldKind.NUMBER]: classifyNumberField,
};
