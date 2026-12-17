import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { ReactElement } from 'react';
import { AppText } from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import { openLink } from '@open-webui-react-native/mobile/shared/utils/navigation';
import { answerElicitation, ElicitationAction } from '@open-webui-react-native/shared/data-access/api';
import { ElicitationContentProps } from '../../types';
import { ContentLayout } from '../content-layout';

export function UrlContent({ elicitation }: ElicitationContentProps): ReactElement {
  const translate = useTranslation('CHAT.ELICITATION_SHEET');

  const { interactionId, url } = elicitation;

  // NOTE: The server asks only to be told the link was opened, so the answer goes at once, without waiting for the browser.
  const handleLinkPress = (): void => {
    if (url) {
      openLink(url);
    }

    answerElicitation(interactionId, { action: ElicitationAction.ACCEPT });
  };

  return (
    <ContentLayout elicitation={elicitation}>
      <AppText className='text-sm-sm sm:text-sm text-text-secondary'>{translate('TEXT_OPEN_LINK')}</AppText>
      {!!url && (
        <AppText className='text-sm-sm sm:text-sm text-brand-primary underline' onPress={handleLinkPress}>
          {url}
        </AppText>
      )}
    </ContentLayout>
  );
}
