import { useSelector } from '@legendapp/state/react';
import { FlashListRef } from '@shopify/flash-list';
import { RefObject, useEffect, useRef } from 'react';
import { elicitationState$, Message } from '@open-webui-react-native/shared/data-access/api';

interface UseScrollToElicitationParams {
  chatId: string;
  messages: Array<Message>;
  listRef: RefObject<FlashListRef<Message> | null>;
  bottomInset: number;
}

interface AwaitedCard {
  messageHeightBeforeCard?: number;
}

// NOTE: A person who scrolled up stopped the list from following new content, and a question waits
// only so long for an answer, so its card has to be brought into view, in two steps. When the question
// arrives, the scroll view itself jumps to the end of its content: from far above, the list's own
// `scrollToEnd` and `scrollToIndex` did not move the list on a device, and the jump mounts the message.
// Then the returned function, meant for the list's
// `onContentSizeChange`, scrolls once more as soon as the message has been measured again with its card:
// a scroll made before that lands short, with the card's buttons under the composer.
export function useScrollToElicitation({
  chatId,
  messages,
  listRef,
  bottomInset,
}: UseScrollToElicitationParams): () => void {
  const interactionId = useSelector(
    () => elicitationState$.pending.get().find((elicitation) => elicitation.chatId === chatId)?.interactionId,
  );
  const awaitedCardRef = useRef<AwaitedCard | undefined>(undefined);

  // NOTE: Reads the messages of the latest render: the effect and the returned function are made on every render.
  const getCardMessageIndex = (): number => {
    const messageId = elicitationState$.pending.peek().find((elicitation) => elicitation.chatId === chatId)?.messageId;

    return messages.findIndex((message) => message.id === messageId);
  };

  // NOTE: The card is at the bottom of its message, so a message that is not the last one is aligned by its
  // bottom edge, not by its top: a message taller than the screen would keep the card below the fold.
  const scrollToMessageBottom = (index: number): void => {
    if (index === messages.length - 1) {
      listRef.current?.scrollToEnd({ animated: true });
    } else {
      listRef.current?.scrollToIndex({ index, viewPosition: 1, viewOffset: bottomInset, animated: true });
    }
  };

  // NOTE: Runs only when another question takes the first place, not when the messages change.
  useEffect(() => {
    const index = getCardMessageIndex();

    if (interactionId === undefined) {
      awaitedCardRef.current = undefined;

      return;
    }

    awaitedCardRef.current = { messageHeightBeforeCard: listRef.current?.getLayout(index)?.height };

    if (index === messages.length - 1) {
      listRef.current?.getNativeScrollRef()?.scrollToEnd({ animated: false });
    } else if (index !== -1) {
      scrollToMessageBottom(index);
    }
  }, [interactionId]);

  return (): void => {
    const index = getCardMessageIndex();
    const awaitedCard = awaitedCardRef.current;

    if (
      !awaitedCard ||
      index === -1 ||
      listRef.current?.getLayout(index)?.height === awaitedCard.messageHeightBeforeCard
    ) {
      return;
    }

    awaitedCardRef.current = undefined;
    scrollToMessageBottom(index);
  };
}
