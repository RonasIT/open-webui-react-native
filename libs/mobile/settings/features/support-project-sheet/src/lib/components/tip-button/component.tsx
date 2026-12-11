import { ReactElement } from 'react';
import { AppPressable, AppSpinner, AppText, View } from '@open-webui-react-native/mobile/shared/ui/ui-kit';

export interface TipButtonProps {
  label: string;
  description: string;
  displayPrice: string;
  isDisabled: boolean;
  isPurchasing: boolean;
  onPress: () => void;
}

export function TipButton({
  label,
  description,
  displayPrice,
  isDisabled,
  isPurchasing,
  onPress,
}: TipButtonProps): ReactElement {
  return (
    <AppPressable
      disabled={isDisabled}
      onPress={onPress}
      className='min-h-86 justify-center gap-4 border border-text-primary rounded-3xl px-20 py-16 active:border-text-secondary'>
      <View className='flex-row items-start gap-8'>
        <AppText className='flex-1 font-medium tracking-button'>
          {label}
        </AppText>
        {isPurchasing ? (
          <AppSpinner size='small' />
        ) : (
          <AppText className='shrink font-medium tracking-button'>
            {displayPrice}
          </AppText>
        )}
      </View>
      <AppText className='text-sm-sm sm:text-sm leading-small sm:leading-small tracking-small text-text-secondary'>
        {description}
      </AppText>
    </AppPressable>
  );
}
