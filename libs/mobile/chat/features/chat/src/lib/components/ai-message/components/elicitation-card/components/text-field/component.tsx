import { ReactElement } from 'react';
import { TextInputProps } from 'react-native';
import { ElicitationFieldKind, ElicitationTextFormat } from '@open-webui-react-native/shared/data-access/api';
import { ElicitationFieldProps } from '../../types';
import { InputField } from '../input-field';

// NOTE: The date formats are written as the server expects them, so they are not translated.
const inputPropsByFormat: Partial<Record<ElicitationTextFormat, TextInputProps>> = {
  [ElicitationTextFormat.EMAIL]: { keyboardType: 'email-address', autoCapitalize: 'none' },
  [ElicitationTextFormat.URI]: { keyboardType: 'url', autoCapitalize: 'none' },
  [ElicitationTextFormat.DATE]: { placeholder: 'YYYY-MM-DD', autoCapitalize: 'none' },
  [ElicitationTextFormat.DATE_TIME]: { placeholder: 'YYYY-MM-DDTHH:mm:ssZ', autoCapitalize: 'none' },
};

export function TextField({ field, name, control }: ElicitationFieldProps<ElicitationFieldKind.TEXT>): ReactElement {
  return (
    <InputField
      field={field}
      name={name}
      control={control}
      maxLength={field.maxLength}
      {...(field.format && inputPropsByFormat[field.format])}
    />
  );
}
