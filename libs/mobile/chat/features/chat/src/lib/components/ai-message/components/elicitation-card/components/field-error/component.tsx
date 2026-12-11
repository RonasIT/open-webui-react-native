import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { ReactElement } from 'react';
import { AppText } from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import { ElicitationField, ElicitationValueError } from '@open-webui-react-native/shared/data-access/api';
import { captionByError } from './config';

interface FieldErrorProps {
  field: ElicitationField;
  // NOTE: The `message` of the field's React Hook Form error, which is an `ElicitationValueError`.
  message?: string;
}

export function FieldError({ field, message }: FieldErrorProps): ReactElement | null {
  const translate = useTranslation('CHAT.AI_MESSAGE.ELICITATION_FIELD_ERROR');

  const error = Object.values(ElicitationValueError).find((value) => value === message);

  if (!error) {
    return null;
  }

  const { translationKey, getOptions } = captionByError[error];

  return <AppText className='text-xs text-status-danger'>{translate(translationKey, getOptions?.(field))}</AppText>;
}
