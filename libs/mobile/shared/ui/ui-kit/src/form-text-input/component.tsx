import { ReactElement } from 'react';
import { Control, FieldPath, FieldValues, useController, UseControllerProps } from 'react-hook-form';
import { cn } from '@open-webui-react-native/mobile/shared/ui/styles';
import { AppInputProps, AppTextInput } from '../text-input';

export interface FormTextInputProps<T extends FieldValues, TName extends FieldPath<T> = FieldPath<T>> extends Omit<
  AppInputProps,
  'ref' | 'value' | 'onChangeText'
> {
  name: TName;
  control: Control<T>;
  rules?: UseControllerProps<T, TName>['rules'];
}

export function FormTextInput<T extends FieldValues, TName extends FieldPath<T> = FieldPath<T>>({
  name,
  control,
  rules,
  className,
  onBlur,
  ...restProps
}: FormTextInputProps<T, TName>): ReactElement {
  const { field, fieldState } = useController({ control, name, rules });

  return (
    <AppTextInput
      ref={field.ref}
      value={field.value ? String(field.value) : ''}
      onChangeText={field.onChange}
      onBlur={(event) => {
        field.onBlur();
        onBlur?.(event);
      }}
      className={cn('border border-transparent', fieldState.invalid && 'border-status-danger', className)}
      {...restProps}
    />
  );
}
