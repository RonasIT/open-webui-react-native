import { useSelector } from '@legendapp/state/react';
import { ReactElement, useRef } from 'react';
import { View as RNView } from 'react-native';
import { View } from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import { getActiveElicitation } from '@open-webui-react-native/shared/data-access/api';
import { elicitationCardByMode } from './config';

interface ElicitationCardProps {
  messageId: string;
  onLayout?: (interactionId: string, card: RNView | null) => void;
}

export function ElicitationCard({ messageId, onLayout }: ElicitationCardProps): ReactElement | null {
  const cardRef = useRef<RNView>(null);
  const elicitation = useSelector(() => getActiveElicitation(messageId));

  if (!elicitation) {
    return null;
  }

  const Card = elicitationCardByMode[elicitation.mode];

  return (
    <View
      ref={cardRef}
      className='mt-8'
      onLayout={() => onLayout?.(elicitation.interactionId, cardRef.current)}>
      {/* NOTE: Keyed by question so the form starts over when the next one takes the card's place. */}
      <Card key={elicitation.interactionId} elicitation={elicitation} />
    </View>
  );
}
