import { ReactElement, Ref, useEffect, useRef, useState } from 'react';
import { I18nManager, Platform, Pressable, TextInput, TextInputInstance, TextInputProps } from 'react-native';
import { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { cn } from '@open-webui-react-native/mobile/shared/ui/styles';
import { IconButton } from '../icon-button';
import { AppText } from '../text';
import { AnimatedView, View } from '../view';

export type FloatedLabelInputProps = {
  label?: string;
  error?: string;
  helperText?: string;
  disabled?: boolean;
  isPassword?: boolean;
  className?: string;
  textClassName?: string;
  accessoryRight?: ReactElement;
  ref?: Ref<TextInputInstance>;
} & TextInputProps;

const baseClasses = {
  containerClasses:
    'flex-row gap-8 px-12 py-6 min-h-[56px] rounded-xl w-full justify-end items-center border border-transparent bg-background-secondary ',
  textClasses: 'text-md-sm sm:text-md text-text-primary self-end p-[0px]',
};

export const FloatedLabelInput = ({
  label,
  value,
  placeholder,
  error,
  helperText,
  disabled,
  isPassword,
  className,
  textClassName,
  accessoryRight,
  ref,
  onFocus,
  onBlur,
  ...inputProps
}: FloatedLabelInputProps): ReactElement => {
  const isIos = Platform.OS === 'ios';
  const inputRef = useRef<TextInputInstance>(null);
  const isRtl = I18nManager.isRTL;

  const labelTop = useSharedValue(16);
  const labelOffset = useSharedValue(0);
  const labelScale = useSharedValue(1);

  const [secured, setSecured] = useState(true);
  const [isFocused, setIsFocused] = useState(false);

  const isLabelFloated = (isFocused || !!value) && !!label;

  const labelAnimatedStyle = useAnimatedStyle(() => ({
    top: labelTop.value,
    left: labelOffset.value,
    transform: [{ scale: labelScale.value }],
  }));

  const accessoryRightComponent = isPassword ? (
    <IconButton iconName={secured ? 'eye' : 'eyeClosed'} onPress={() => setSecured(!secured)} />
  ) : (
    accessoryRight
  );

  const handleFocus: TextInputProps['onFocus'] = (e): void => {
    setIsFocused(true);
    onFocus?.(e);
  };

  const handleBlur: TextInputProps['onBlur'] = (e): void => {
    setIsFocused(false);
    onBlur?.(e);
  };

  // NOTE: Android's native text input ignores hitSlop, so the label and the padding above the text
  // are not tappable; the container focuses the input instead.
  const handleContainerPress = (): void => {
    if (!disabled) {
      inputRef.current?.focus();
    }
  };

  const setInputRef = (instance: TextInputInstance | null): void => {
    inputRef.current = instance;

    if (typeof ref === 'function') {
      ref(instance);
    } else if (ref) {
      ref.current = instance;
    }
  };

  useEffect(() => {
    labelTop.value = withTiming(isLabelFloated ? 4 : 16, { duration: 180 });
    labelOffset.value = withTiming(isLabelFloated ? 4 : 0, { duration: 180 });
    labelScale.value = withTiming(isLabelFloated ? 0.8 : 1, { duration: 180 });
  }, [isLabelFloated]);

  return (
    <View className='gap-4'>
      {label && (
        <AnimatedView
          className={cn('absolute z-10 ps-12')}
          style={[labelAnimatedStyle, { transformOrigin: isRtl ? 'right' : 'left' }]}
          pointerEvents='none'>
          <AppText
            pointerEvents='none'
            className={cn('text-md-sm sm:text-md text-text-secondary', isLabelFloated && 'text-text-primary')}>
            {label}
          </AppText>
        </AnimatedView>
      )}
      <Pressable
        accessible={false}
        onPress={handleContainerPress}
        className={cn(
          baseClasses.containerClasses,
          isFocused && 'border-brand-primary bg-background-primary',
          error && 'border-status-danger',
          disabled && 'bg-background-tertiary',
          className,
        )}>
        <TextInput
          ref={setInputRef}
          value={value}
          className={cn(
            baseClasses.textClasses,
            'flex-1 font-inter',
            isIos && '!leading-[0]',
            disabled && 'text-text-tertiary',
            textClassName,
          )}
          editable={!disabled}
          secureTextEntry={secured && isPassword}
          placeholder={isLabelFloated ? placeholder : undefined}
          onFocus={handleFocus}
          onBlur={handleBlur}
          {...inputProps}
        />
        {accessoryRightComponent}
      </Pressable>
      {(error || helperText) && (
        <AppText className={cn('text-sm-sm sm:text-sm', error ? 'text-status-danger' : 'text-text-secondary')}>
          {error || helperText}
        </AppText>
      )}
    </View>
  );
};
