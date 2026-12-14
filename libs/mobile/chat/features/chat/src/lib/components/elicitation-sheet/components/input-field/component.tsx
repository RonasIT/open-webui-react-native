import { ReactElement } from 'react';
import { useFormState } from 'react-hook-form';
import { FormTextInput, FormTextInputProps, View } from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import {
  ElicitationField,
  ElicitationValue,
  getElicitationValueError,
} from '@open-webui-react-native/shared/data-access/api';
import { ElicitationFormValues } from '../../types';
import { FieldError } from '../field-error';
import { FieldLabel } from '../field-label';

interface InputFieldProps extends Omit<FormTextInputProps<ElicitationFormValues, `values.${number}`>, 'rules'> {
  field: ElicitationField;
}

export function InputField({ field, ...inputProps }: InputFieldProps): ReactElement {
  const formState = useFormState({ control: inputProps.control, name: inputProps.name });

  // NOTE: Not read as `formState.errors`: React Hook Form changes that object in place, so React Compiler
  // would keep the first caption it computed. Passing `formState` itself, a new object on every change, makes
  // the caption follow the error.
  const error = inputProps.control.getFieldState(inputProps.name, formState).error;

  return (
    <View className='gap-6'>
      {/* NOTE: The label fills the width of a row; in a column it would have no height to fill. */}
      <View className='flex-row'>
        <FieldLabel field={field} />
      </View>
      <FormTextInput
        className='bg-background-primary'
        // NOTE: A form of an MCP server is not a login: without these Android offers the saved password of the
        // device on an email field, and iOS suggests its saved values.
        autoComplete='off'
        importantForAutofill='no'
        textContentType='none'
        rules={{ validate: (value: ElicitationValue | undefined) => getElicitationValueError(field, value) }}
        {...inputProps}
      />
      <FieldError field={field} message={error?.message} />
    </View>
  );
}
