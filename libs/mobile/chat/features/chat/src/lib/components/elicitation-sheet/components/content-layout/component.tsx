import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { ReactElement, ReactNode } from 'react';
import { AppButton, AppText, Icon, View } from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import { answerElicitation, ElicitationAction } from '@open-webui-react-native/shared/data-access/api';
import { ElicitationContentProps } from '../../types';

interface ContentLayoutProps extends ElicitationContentProps {
  onSubmitPress?: () => void;
  children?: ReactNode;
}

export function ContentLayout({ elicitation, onSubmitPress, children }: ContentLayoutProps): ReactElement {
  const translate = useTranslation('CHAT.ELICITATION_SHEET');

  const { interactionId, serverName, message } = elicitation;

  const handleAnswerPress = (action: ElicitationAction): void => answerElicitation(interactionId, { action });

  return (
    <View className='gap-10 rounded-xl bg-background-secondary px-12 py-10'>
      <View className='flex-row items-center gap-8'>
        <Icon name='message' className='size-20 shrink-0 color-brand-primary' />
        <AppText className='text-sm-sm sm:text-sm min-w-0 flex-1 font-medium text-text-primary'>{serverName}</AppText>
      </View>
      {!!message && <AppText className='text-sm-sm sm:text-sm text-text-secondary'>{message}</AppText>}
      {children}
      <View className='flex-row items-center gap-8'>
        {onSubmitPress && (
          <AppButton
            text={translate('BUTTON_SUBMIT')}
            size='sm'
            className='px-16'
            onPress={onSubmitPress} />
        )}
        <AppButton
          text={translate('BUTTON_DECLINE')}
          size='sm'
          variant='ghost'
          onPress={() => handleAnswerPress(ElicitationAction.DECLINE)}
        />
        <AppButton
          text={translate('BUTTON_CANCEL')}
          size='sm'
          variant='ghost'
          onPress={() => handleAnswerPress(ElicitationAction.CANCEL)}
        />
      </View>
    </View>
  );
}
