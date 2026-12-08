import { ReactElement } from 'react';
import { useController } from 'react-hook-form';
import { cn } from '@open-webui-react-native/mobile/shared/ui/styles';
import { View } from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import { ElicitationFieldKind } from '@open-webui-react-native/shared/data-access/api';
import { AskUserOption } from '../../../ask-user-option';
import { ElicitationFieldProps } from '../../types';
import { FieldLabel } from '../field-label';

export function ChoiceField({
  field,
  name,
  control,
}: ElicitationFieldProps<ElicitationFieldKind.CHOICE>): ReactElement {
  const { options, isMultiple, isRequired, minItems = 0, maxItems = Infinity } = field;

  const {
    field: { value, onChange },
    fieldState,
  } = useController({
    control,
    name,
    rules: {
      required: isRequired,
      // NOTE: A field with nothing chosen is checked too, so that `minItems` holds for a field left alone.
      validate: (currentValue) => {
        const count = Array.isArray(currentValue) ? currentValue.length : 0;

        return !isMultiple || (count >= minItems && count <= maxItems);
      },
    },
  });

  const chosenValues = Array.isArray(value) ? value : typeof value === 'string' ? [value] : [];

  const handleOptionPress = (optionValue: string): void => {
    const isChosen = chosenValues.includes(optionValue);

    if (!isMultiple) {
      return onChange(isChosen ? undefined : optionValue);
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
    </View>
  );
}
