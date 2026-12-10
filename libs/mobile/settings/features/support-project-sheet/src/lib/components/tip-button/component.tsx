import { ReactElement } from 'react';
import { AppPressable, AppSpinner, AppText, View } from '@open-webui-react-native/mobile/shared/ui/ui-kit';

export interface TipButtonProps {
  label: string;
  description: string;
  displayPrice: string;
  isDisabled?: boolean;
  isPurchasing?: boolean;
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
      className='gap-4 border border-text-primary rounded-3xl px-20 py-18 active:border-text-secondary'>
      <View className='flex-row items-center gap-8'>
        <AppText numberOfLines={1} className='flex-1 font-medium'>
          {label}
        </AppText>
        {isPurchasing ? (
          <AppSpinner size='small' />
        ) : (
          <AppText numberOfLines={1} className='font-medium'>
            {displayPrice}
          </AppText>
        )}
      </View>
      <AppText className='text-sm-sm sm:text-sm text-text-secondary'>{description}</AppText>
    </AppPressable>
  );
}
