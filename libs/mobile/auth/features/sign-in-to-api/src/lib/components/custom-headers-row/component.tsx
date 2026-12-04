import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { ReactElement } from 'react';
import { AppPressable, AppText, Icon, View } from '@open-webui-react-native/mobile/shared/ui/ui-kit';

interface CustomHeadersRowProps {
  count: number;
  isDisabled: boolean;
  onPress: () => void;
}

export function CustomHeadersRow({ count, isDisabled, onPress }: CustomHeadersRowProps): ReactElement {
  const translate = useTranslation('AUTH.SIGN_IN_TO_API.CUSTOM_HEADERS_ROW');

  return (
    <View className='gap-8'>
      <AppText className='text-sm-sm sm:text-sm text-text-secondary'>
        {translate('TEXT_ADDITIONAL_CONNECTION_SETTINGS')}
      </AppText>
      <AppPressable
        testID='connect-custom-headers'
        className='flex-row items-start gap-12 rounded-xl border border-background-tertiary p-16'
        disabled={isDisabled}
        onPress={onPress}>
        <View className='flex-1 gap-4'>
          <AppText className='text-md-sm sm:text-md font-medium'>{translate('TEXT_CUSTOM_REQUEST_HEADERS')}</AppText>
          <AppText className='text-sm-sm sm:text-sm text-text-secondary'>
            {translate('TEXT_CUSTOM_REQUEST_HEADERS_DESCRIPTION')}
          </AppText>
        </View>
        <View className='flex-row items-center gap-12'>
          {count > 0 && (
            <View className='size-24 items-center justify-center rounded-full bg-brand-primary'>
              <AppText testID='connect-custom-headers-count' className='text-sm-sm sm:text-sm text-white font-medium'>
                {count}
              </AppText>
            </View>
          )}
          <Icon name='chevronRight' />
        </View>
      </AppPressable>
    </View>
  );
}
