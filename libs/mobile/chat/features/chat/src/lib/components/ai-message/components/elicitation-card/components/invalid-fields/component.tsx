import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { ReactElement } from 'react';
import { AppText, View } from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import { ElicitationFieldBase } from '@open-webui-react-native/shared/data-access/api';

interface InvalidFieldsProps {
  fields: Array<ElicitationFieldBase>;
}

export function InvalidFields({ fields }: InvalidFieldsProps): ReactElement {
  const translate = useTranslation('CHAT.ELICITATION_INVALID_FIELDS');

  return (
    <View className='gap-4'>
      {fields.map(({ key, title }) => (
        <AppText key={key} className='text-sm-sm sm:text-sm text-status-danger'>
          {translate('TEXT_INVALID_VALUE', { name: title })}
        </AppText>
      ))}
    </View>
  );
}
