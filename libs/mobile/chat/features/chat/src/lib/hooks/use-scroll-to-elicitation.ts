import { useSelector } from '@legendapp/state/react';
import { FlashListRef } from '@shopify/flash-list';
import { RefObject, useCallback, useEffect, useRef } from 'react';
import { elicitationState$, Message } from '@open-webui-react-native/shared/data-access/api';

interface UseScrollToElicitationParams {
  chatId: string;
  listRef: RefObject<FlashListRef<Message> | null>;
}

const SCROLL_DELAY = 300;

// NOTE: A question card is always in the last message, at the bottom of the chat, and a question waits only so long
// for an answer, so the list is scrolled to its end when a question arrives, even when the person scrolled away.
// The scroll view itself is scrolled: the list's own `scrollToEnd` did not move the list on a device from far above.
// The returned function, meant for the `onLayout` of the card, scrolls once more when the card has been laid out:
// the first scroll comes before the card has its height.
export function useScrollToElicitation({
  chatId,
  listRef,
}: UseScrollToElicitationParams): (interactionId: string) => void {
  const interactionId = useSelector(
    () => elicitationState$.pending.get().find((elicitation) => elicitation.chatId === chatId)?.interactionId,
  );
  const scrolledInteractionIdRef = useRef<string | undefined>(undefined);

  const scrollTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(scrollTimeoutRef.current), []);

  const scrollToEnd = useCallback(
    (animated: boolean): void => {
      listRef.current?.getNativeScrollRef()?.scrollToEnd({ animated });
    },
    [listRef],
  );

  useEffect(() => {
    if (interactionId !== undefined) {
      scrollToEnd(false);
    }
  }, [interactionId, scrollToEnd]);

  return useCallback(
    (cardInteractionId: string): void => {
      if (scrolledInteractionIdRef.current === cardInteractionId) {
        return;
      }

      scrolledInteractionIdRef.current = cardInteractionId;
      scrollToEnd(false);
      // NOTE: The list takes the height of the card into its content a moment after the card reports its layout.
      // The first scrolls are a jump, so that the message is on the screen; this one is the visible movement.
      clearTimeout(scrollTimeoutRef.current);
      scrollTimeoutRef.current = setTimeout(() => scrollToEnd(true), SCROLL_DELAY);
    },
    [scrollToEnd],
  );
}
