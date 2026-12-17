import { ReactElement } from 'react';
import { KeyboardTypeOptions, Platform } from 'react-native';
import { ElicitationFieldKind, ElicitationNumberField } from '@open-webui-react-native/shared/data-access/api';
import { ElicitationFieldProps } from '../../types';
import { InputField } from '../input-field';

// NOTE: The iOS number and decimal pads have no minus key, so a field that allows a negative number gets the iOS
// keyboard of digits and punctuation; Android's `numeric` keyboard has a minus.
const getKeyboardType = (field: ElicitationNumberField): KeyboardTypeOptions => {
  if ((field.minimum ?? -1) < 0) {
    return Platform.OS === 'ios' ? 'numbers-and-punctuation' : 'numeric';
  }

  return field.isInteger ? 'number-pad' : 'decimal-pad';
};

export function NumberField({
  field,
  name,
  control,
}: ElicitationFieldProps<ElicitationFieldKind.NUMBER>): ReactElement {
  return <InputField
    field={field}
    name={name}
    control={control}
    keyboardType={getKeyboardType(field)} />;
}
