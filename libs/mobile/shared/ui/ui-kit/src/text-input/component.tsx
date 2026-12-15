import { BottomSheetTextInput as BottomSheetTextInputComponent } from '@gorhom/bottom-sheet';
import { ComponentProps, ReactElement, Ref } from 'react';
import { Platform, TextInput, TextInputInstance, TextInputProps, View } from 'react-native';
import { cn, colors } from '@open-webui-react-native/mobile/shared/ui/styles';

export type AppInputProps = {
  label?: string;
  accessoryLeft?: ReactElement;
  accessoryBottom?: ReactElement;
  accessoryTop?: ReactElement;
  maxHeight?: number;
  className?: string;
  textClassName?: string;
  ref?: Ref<TextInputInstance>;
} & TextInputProps;

const baseClasses = {
  containerClasses: 'w-full bg-background-secondary justify-center p-12 min-h-[44px] rounded-xl',
  textClasses: 'flex-1 text-sm-sm sm:text-sm text-text-primary p-[0px]',
};

export const AppTextInput = ({
  onFocus,
  onBlur,
  label,
  accessoryLeft,
  accessoryBottom,
  accessoryTop,
  maxHeight = 0,
  className,
  textClassName,
  hitSlop,
  ref,
  ...inputProps
}: AppInputProps): ReactElement => {
  const isIos = Platform.OS === 'ios';

  return (
    <View className={cn(baseClasses.containerClasses, className)}>
      {accessoryTop}
      <View className={`flex-row gap-12 items-center max-h-[${maxHeight}]`}>
        {accessoryLeft}
        <TextInput
          ref={ref}
          className={cn(baseClasses.textClasses, isIos && '!leading-[0]', textClassName)}
          placeholderTextColor={colors.textSecondary}
          onFocus={onFocus}
          onBlur={onBlur}
          hitSlop={typeof hitSlop === 'number' ? hitSlop : { top: 12, bottom: 12, ...hitSlop }}
          {...inputProps}
        />
      </View>
      {accessoryBottom}
    </View>
  );
};

export type BottomSheetTextInputRef = TextInputInstance;

export type BottomSheetTextInputProps = Omit<AppInputProps, 'ref'> & {
  ref?: Ref<BottomSheetTextInputRef>;
};

export const BottomSheetTextInput = ({
  onFocus,
  onBlur,
  label,
  accessoryLeft,
  accessoryBottom,
  accessoryTop,
  maxHeight = 0,
  className,
  textClassName,
  hitSlop,
  ref,
  ...inputProps
}: BottomSheetTextInputProps): ReactElement => {
  const isIos = Platform.OS === 'ios';

  return (
    <View className={cn(baseClasses.containerClasses, className)}>
      {accessoryTop}
      <View className={`flex-row gap-12 items-center max-h-[${maxHeight}]`}>
        {accessoryLeft}
        <BottomSheetTextInputComponent
          // NOTE: @gorhom/bottom-sheet types its ref as gesture-handler's TextInput component instead of
          // RN's TextInputInstance, though it forwards to the native TextInput.
          ref={ref as unknown as ComponentProps<typeof BottomSheetTextInputComponent>['ref']}
          className={cn(baseClasses.textClasses, isIos && '!leading-[0]', textClassName)}
          placeholderTextColor={colors.textSecondary}
          onFocus={onFocus}
          onBlur={onBlur}
          hitSlop={typeof hitSlop === 'number' ? hitSlop : { top: 12, bottom: 12, ...hitSlop }}
          {...inputProps}
        />
      </View>
      {accessoryBottom}
    </View>
  );
};
