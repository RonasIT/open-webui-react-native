import { ReactElement } from 'react';
import { ElicitationFieldKind } from '@open-webui-react-native/shared/data-access/api';
import { ElicitationFieldProps } from '../../types';
import { InputField } from '../input-field';
import { inputPropsByFormat } from './config';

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
