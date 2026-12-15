import { ReactElement } from 'react';
import { useController } from 'react-hook-form';
import { cn } from '@open-webui-react-native/mobile/shared/ui/styles';
import { View } from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import {
  ElicitationFieldKind,
  ElicitationValue,
  getElicitationValueError,
} from '@open-webui-react-native/shared/data-access/api';
import { AskUserOption } from '../../../ai-message/components/ask-user-option';
import { ElicitationFieldProps } from '../../types';
import { FieldError } from '../field-error';
import { FieldLabel } from '../field-label';

const getChosenValues = (value: ElicitationValue | undefined): Array<string> => {
  if (Array.isArray(value)) {
    return value;
  }

  return typeof value === 'string' ? [value] : [];
};

export function ChoiceField({
  field,
  name,
  control,
}: ElicitationFieldProps<ElicitationFieldKind.CHOICE>): ReactElement {
  const { options, isMultiple } = field;

  const {
    field: { value, onChange },
    fieldState,
  } = useController({
    control,
    name,
    rules: { validate: (currentValue: ElicitationValue | undefined) => getElicitationValueError(field, currentValue) },
  });

  const chosenValues = getChosenValues(value);

  const handleOptionPress = (optionValue: string): void => {
    const isChosen = chosenValues.includes(optionValue);

    // NOTE: An empty string, not `undefined`: React Hook Form shows the field's default value in place of `undefined`,
    // so a default option tapped off would keep its checkmark and stay unsent.
    if (!isMultiple) {
      return onChange(isChosen ? '' : optionValue);
    }

    // NOTE: Keeps the options' order, not the order of the taps.
    onChange(
      options
        .map((option) => option.value)
        .filter((item) => (item === optionValue ? !isChosen : chosenValues.includes(item))),
    );
  };

  return (
    <View className='gap-6'>
      <FieldLabel field={field} />
      <View className={cn('gap-4 rounded-xl border border-transparent', fieldState.invalid && 'border-status-danger')}>
        {options.map((option) => (
          <AskUserOption
            key={option.value}
            label={option.label}
            isSelected={chosenValues.includes(option.value)}
            onPress={() => handleOptionPress(option.value)}
          />
        ))}
      </View>
      <FieldError field={field} message={fieldState.error?.message} />
    </View>
  );
}
