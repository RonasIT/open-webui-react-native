import { useSelector } from '@legendapp/state/react';
import { ReactElement } from 'react';
import { View } from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import { getActiveElicitation } from '@open-webui-react-native/shared/data-access/api';
import { elicitationCardByMode } from './config';

interface ElicitationCardProps {
  messageId: string;
  onLayout?: (interactionId: string) => void;
}

export function ElicitationCard({ messageId, onLayout }: ElicitationCardProps): ReactElement | null {
  const elicitation = useSelector(() => getActiveElicitation(messageId));

  if (!elicitation) {
    return null;
  }

  const Card = elicitationCardByMode[elicitation.mode];

  return (
    // NOTE: Keyed by question so the wrapper mounts again for the next one and reports its layout, even when the
    // next card has the same size.
    <View
      key={elicitation.interactionId}
      className='mt-8'
      onLayout={() => onLayout?.(elicitation.interactionId)}>
      <Card elicitation={elicitation} />
    </View>
  );
}
