import { BottomSheetModal } from '@gorhom/bottom-sheet';
import { ReactElement, RefObject } from 'react';
import { AppBottomSheet, AppButton, AppText, Icon, View } from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import { useBottomInset } from '@open-webui-react-native/mobile/shared/utils/use-bottom-inset';

export type ProxyCredentialsSheetProps = {
  sheetRef: RefObject<BottomSheetModal | null>;
  title: string;
  description: string;
  primaryButtonText?: string;
  onPrimaryPress?: () => void;
  signOutButtonText: string;
  onSignOutPress: () => void;
};

export function ProxyCredentialsSheet({
  sheetRef,
  title,
  description,
  primaryButtonText,
  onPrimaryPress,
  signOutButtonText,
  onSignOutPress,
}: ProxyCredentialsSheetProps): ReactElement {
  const bottomInset = useBottomInset();

  return (
    <AppBottomSheet
      ref={sheetRef}
      isDismissible={false}
      isScrollable
      snapPoints={['100%']}
      content={
        <View className='flex-1 gap-16 py-16' style={{ paddingBottom: bottomInset }}>
          <View className='flex-1 items-center justify-center gap-32 py-40'>
            <Icon
              name='sadFace'
              width={120}
              height={120}
              className='color-text-tertiary' />
            <View className='w-full gap-8'>
              <AppText className='text-h3-sm sm:text-h3 font-medium text-center'>{title}</AppText>
              <AppText className='text-md-sm sm:text-md text-center'>{description}</AppText>
            </View>
          </View>
          {!!primaryButtonText && <AppButton
            text={primaryButtonText}
            variant='outline'
            onPress={onPrimaryPress} />}
          <AppButton
            text={signOutButtonText}
            variant='outline'
            onPress={onSignOutPress} />
        </View>
      }
    />
  );
}
