import { useSelector } from '@legendapp/state/react';
import { ReactElement } from 'react';
import { View } from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import { getActiveElicitation } from '@open-webui-react-native/shared/data-access/api';
import { elicitationCardByMode } from './config';

interface ElicitationCardProps {
  messageId: string;
}

export function ElicitationCard({ messageId }: ElicitationCardProps): ReactElement | null {
  const elicitation = useSelector(() => getActiveElicitation(messageId));

  if (!elicitation) {
    return null;
  }

  const Card = elicitationCardByMode[elicitation.mode];

  return (
    <View className='mt-8'>
      {/* NOTE: Keyed by question so the form starts over when the next one takes the card's place. */}
      <Card key={elicitation.interactionId} elicitation={elicitation} />
    </View>
  );
}
