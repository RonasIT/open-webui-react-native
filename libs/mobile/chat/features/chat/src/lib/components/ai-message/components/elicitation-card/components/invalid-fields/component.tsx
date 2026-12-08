import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { ReactElement } from 'react';
import { AppText, View } from '@open-webui-react-native/mobile/shared/ui/ui-kit';

interface InvalidFieldsProps {
  titles: Array<string>;
}

export function InvalidFields({ titles }: InvalidFieldsProps): ReactElement {
  const translate = useTranslation('CHAT.ELICITATION_INVALID_FIELDS');

  return (
    <View className='gap-4'>
      {titles.map((title) => (
        <AppText key={title} className='text-sm-sm sm:text-sm text-status-danger'>
          {translate('TEXT_INVALID_VALUE', { name: title })}
        </AppText>
      ))}
    </View>
  );
}
