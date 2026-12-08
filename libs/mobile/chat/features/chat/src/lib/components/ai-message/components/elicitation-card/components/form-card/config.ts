import { ComponentType } from 'react';
import { ElicitationFieldKind } from '@open-webui-react-native/shared/data-access/api';
import { ElicitationFieldProps } from '../../types';
import { BooleanField } from '../boolean-field';

export const elicitationFieldComponentByKind: {
  [TKind in ElicitationFieldKind]: ComponentType<ElicitationFieldProps<TKind>>;
} = {
  [ElicitationFieldKind.BOOLEAN]: BooleanField,
};
