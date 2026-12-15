import { ReactElement } from 'react';
import { FormSwitch, View } from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import { ElicitationFieldKind } from '@open-webui-react-native/shared/data-access/api';
import { ElicitationFieldProps } from '../../types';
import { FieldLabel } from '../field-label';

export function BooleanField({
  field,
  name,
  control,
}: ElicitationFieldProps<ElicitationFieldKind.BOOLEAN>): ReactElement {
  return (
    <View className='flex-row items-center gap-12 rounded-xl bg-background-primary px-12 py-10'>
      <FieldLabel field={field} />
      <FormSwitch name={name} control={control} />
    </View>
  );
}
