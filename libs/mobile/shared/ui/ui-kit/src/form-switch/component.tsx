import { ReactElement } from 'react';
import { Control, FieldValues, Path, useController } from 'react-hook-form';
import { AppSwitch, AppSwitchProps } from '../switch';

export interface FormSwitchProps<T extends FieldValues> extends Omit<AppSwitchProps, 'value' | 'onValueChange'> {
  name: Path<T>;
  control: Control<T>;
}

export function FormSwitch<T extends FieldValues>({ name, control, ...restProps }: FormSwitchProps<T>): ReactElement {
  const { field } = useController({ control, name });

  return <AppSwitch
    value={Boolean(field.value)}
    onValueChange={field.onChange}
    {...restProps} />;
}
