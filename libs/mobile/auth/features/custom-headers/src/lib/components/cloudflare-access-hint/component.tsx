import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { ReactElement } from 'react';
import { AppPressable, AppText, Icon, View } from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import { CustomHeader } from '@open-webui-react-native/shared/data-access/auth';
import { CloudflareAccessHeaderName } from '../../enums';

interface CloudflareAccessHintProps {
  headers: Array<CustomHeader>;
  onNamePress: (name: string) => void;
}

export function CloudflareAccessHint({ headers, onNamePress }: CloudflareAccessHintProps): ReactElement {
  const translate = useTranslation('AUTH.CUSTOM_HEADERS.CLOUDFLARE_ACCESS_HINT');

  const renderName = (name: string): ReactElement => {
    const isAdded = headers.some((header) => header.name.toLowerCase() === name.toLowerCase());

    return (
      <View key={name} className='flex-row items-center justify-between'>
        {isAdded ? (
          <AppText className='text-sm-sm sm:text-sm'>{name}</AppText>
        ) : (
          <AppPressable hitSlop={8} onPress={() => onNamePress(name)}>
            <AppText className='text-sm-sm sm:text-sm text-brand-primary'>{name}</AppText>
          </AppPressable>
        )}
        {isAdded && <Icon
          name='tick'
          width={16}
          height={16} />}
      </View>
    );
  };

  return (
    <View className='gap-12'>
      <AppText className='text-sm-sm sm:text-sm'>{translate('TEXT_ADD_HEADERS_FOR_CLOUDFLARE_ACCESS')}</AppText>
      {Object.values(CloudflareAccessHeaderName).map(renderName)}
    </View>
  );
}
