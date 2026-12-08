import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { ReactElement } from 'react';
import { AppText, View } from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import { ElicitationFieldBase } from '@open-webui-react-native/shared/data-access/api';

interface FieldLabelProps {
  field: ElicitationFieldBase;
}

export function FieldLabel({ field }: FieldLabelProps): ReactElement {
  const translate = useTranslation('CHAT.AI_MESSAGE.ELICITATION_CARD');

  const { title, description, isRequired } = field;

  return (
    <View className='min-w-0 flex-1'>
      <View className='flex-row flex-wrap items-baseline gap-x-8'>
        <AppText className='text-sm-sm sm:text-sm font-medium text-text-primary'>{title}</AppText>
        {isRequired && <AppText className='text-xs text-text-secondary'>{translate('TEXT_REQUIRED')}</AppText>}
      </View>
      {!!description && <AppText className='text-xs mt-4 text-text-secondary'>{description}</AppText>}
    </View>
  );
}
