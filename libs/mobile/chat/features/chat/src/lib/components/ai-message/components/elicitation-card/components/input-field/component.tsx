import { ReactElement } from 'react';
import { FormTextInput, FormTextInputProps, View } from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import {
  ElicitationField,
  ElicitationValue,
  getElicitationValueError,
} from '@open-webui-react-native/shared/data-access/api';
import { ElicitationFormValues } from '../../types';
import { FieldLabel } from '../field-label';

interface InputFieldProps extends Omit<FormTextInputProps<ElicitationFormValues, `values.${number}`>, 'rules'> {
  field: ElicitationField;
}

export function InputField({ field, ...inputProps }: InputFieldProps): ReactElement {
  return (
    <View className='gap-6'>
      {/* NOTE: The label fills the width of a row; in a column it would have no height to fill. */}
      <View className='flex-row'>
        <FieldLabel field={field} />
      </View>
      <FormTextInput
        className='bg-background-primary'
        rules={{ validate: (value: ElicitationValue | undefined) => getElicitationValueError(field, value) }}
        {...inputProps}
      />
    </View>
  );
}
