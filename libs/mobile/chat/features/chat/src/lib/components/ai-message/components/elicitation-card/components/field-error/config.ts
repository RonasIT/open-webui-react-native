import {
  ElicitationField,
  ElicitationFieldKind,
  ElicitationValueError,
} from '@open-webui-react-native/shared/data-access/api';

interface FieldErrorCaption {
  translationKey: string;
  getOptions?: (field: ElicitationField) => Record<string, number | undefined>;
}

export const captionByError: Record<ElicitationValueError, FieldErrorCaption> = {
  [ElicitationValueError.REQUIRED]: { translationKey: 'ERROR_REQUIRED' },
  [ElicitationValueError.TOO_SHORT]: {
    translationKey: 'ERROR_TOO_SHORT',
    getOptions: (field) => ({ count: field.kind === ElicitationFieldKind.TEXT ? field.minLength : undefined }),
  },
  [ElicitationValueError.INVALID_EMAIL]: { translationKey: 'ERROR_INVALID_EMAIL' },
  [ElicitationValueError.INVALID_DATE]: { translationKey: 'ERROR_INVALID_DATE' },
  [ElicitationValueError.BELOW_MINIMUM]: {
    translationKey: 'ERROR_BELOW_MINIMUM',
    getOptions: (field) => ({ value: field.kind === ElicitationFieldKind.NUMBER ? field.minimum : undefined }),
  },
  [ElicitationValueError.ABOVE_MAXIMUM]: {
    translationKey: 'ERROR_ABOVE_MAXIMUM',
    getOptions: (field) => ({ value: field.kind === ElicitationFieldKind.NUMBER ? field.maximum : undefined }),
  },
  [ElicitationValueError.NOT_A_NUMBER]: { translationKey: 'ERROR_NOT_A_NUMBER' },
  [ElicitationValueError.NOT_A_WHOLE_NUMBER]: { translationKey: 'ERROR_NOT_A_WHOLE_NUMBER' },
  [ElicitationValueError.TOO_FEW_CHOICES]: {
    translationKey: 'ERROR_TOO_FEW_CHOICES',
    getOptions: (field) => ({ count: field.kind === ElicitationFieldKind.CHOICE ? field.minItems : undefined }),
  },
  [ElicitationValueError.TOO_MANY_CHOICES]: {
    translationKey: 'ERROR_TOO_MANY_CHOICES',
    getOptions: (field) => ({ count: field.kind === ElicitationFieldKind.CHOICE ? field.maxItems : undefined }),
  },
};
