import { ReactElement } from 'react';
import { ElicitationFieldKind } from '@open-webui-react-native/shared/data-access/api';
import { ElicitationFieldProps } from '../../types';
import { InputField } from '../input-field';

export function NumberField({
  field,
  name,
  control,
}: ElicitationFieldProps<ElicitationFieldKind.NUMBER>): ReactElement {
  return (
    <InputField
      field={field}
      name={name}
      control={control}
      keyboardType={field.isInteger ? 'number-pad' : 'decimal-pad'}
    />
  );
}
