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

// NOTE: A person who scrolled up stopped the list from following new content, and a question waits
// only so long for an answer, so its card has to be brought into view. One scroll when the question
// arrives, which also mounts the message when it is far off screen, and one more when the content size
// changes after that: only then the card has its height, and a scroll made before it lands short, with
// the card's buttons under the composer. The returned function is for the list's `onContentSizeChange`.
export function useScrollToElicitation({
  chatId,
  messages,
  listRef,
  bottomInset,
}: UseScrollToElicitationParams): () => void {
  const interactionId = useSelector(
    () => elicitationState$.pending.get().find((elicitation) => elicitation.chatId === chatId)?.interactionId,
  );
  const isAwaitingCardLayoutRef = useRef(false);

  // NOTE: Reads the messages of the latest render: the effect and the returned function are made on every render.
  const scrollToCard = (): boolean => {
    const messageId = elicitationState$.pending.peek().find((elicitation) => elicitation.chatId === chatId)?.messageId;
    const index = messages.findIndex((message) => message.id === messageId);

    if (index === -1) {
      return false;
    }

    // NOTE: The card is at the bottom of its message, so the message is aligned by its bottom edge, not
    // by its top: a message taller than the screen would keep the card below the fold.
    if (index === messages.length - 1) {
      listRef.current?.scrollToEnd({ animated: true });
    } else {
      listRef.current?.scrollToIndex({ index, viewPosition: 1, viewOffset: bottomInset, animated: true });
    }

    return true;
  };

  // NOTE: Runs only when another question takes the first place, not when the messages change.
  useEffect(() => {
    isAwaitingCardLayoutRef.current = interactionId !== undefined;
    scrollToCard();
  }, [interactionId]);

  return (): void => {
    if (isAwaitingCardLayoutRef.current && scrollToCard()) {
      isAwaitingCardLayoutRef.current = false;
    }
  };
}
