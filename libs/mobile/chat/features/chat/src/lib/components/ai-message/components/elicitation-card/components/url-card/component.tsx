import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { ReactElement } from 'react';
import { openLink } from '@open-webui-react-native/mobile/shared/features/markdown-view';
import { AppText } from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import { answerElicitation, ElicitationAction } from '@open-webui-react-native/shared/data-access/api';
import { ElicitationCardContentProps } from '../../types';
import { CardLayout } from '../card-layout';

export function UrlCard({ elicitation }: ElicitationCardContentProps): ReactElement {
  const translate = useTranslation('CHAT.AI_MESSAGE.ELICITATION_URL_CARD');

  const { interactionId, url } = elicitation;

  // NOTE: The server asks only to be told the link was opened, so the answer goes at once, without waiting for the browser.
  const handleLinkPress = (): void => {
    if (url) {
      openLink(url);
    }

    answerElicitation(interactionId, { action: ElicitationAction.ACCEPT });
  };

  return (
    <CardLayout elicitation={elicitation}>
      <AppText className='text-sm-sm sm:text-sm text-text-secondary'>{translate('TEXT_OPEN_LINK')}</AppText>
      {!!url && (
        <AppText className='text-sm-sm sm:text-sm text-brand-primary underline' onPress={handleLinkPress}>
          {url}
        </AppText>
      )}
    </CardLayout>
  );
}
