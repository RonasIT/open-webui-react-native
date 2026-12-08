import { ComponentType } from 'react';
import { ElicitationFieldKind } from '@open-webui-react-native/shared/data-access/api';
import { ElicitationFieldProps } from '../../types';
import { BooleanField } from '../boolean-field';
import { NumberField } from '../number-field';
import { TextField } from '../text-field';

export const elicitationFieldComponentByKind: {
  [TKind in ElicitationFieldKind]: ComponentType<ElicitationFieldProps<TKind>>;
} = {
  [ElicitationFieldKind.BOOLEAN]: BooleanField,
  [ElicitationFieldKind.TEXT]: TextField,
  [ElicitationFieldKind.NUMBER]: NumberField,
};
