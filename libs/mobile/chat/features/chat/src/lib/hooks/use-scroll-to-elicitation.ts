import { useSelector } from '@legendapp/state/react';
import { FlashListRef } from '@shopify/flash-list';
import { RefObject, useCallback, useEffect, useRef } from 'react';
import { View } from 'react-native';
import { KeyboardEvents, useKeyboardState } from 'react-native-keyboard-controller';
import { elicitationState$, Message } from '@open-webui-react-native/shared/data-access/api';

interface UseScrollToElicitationParams {
  chatId: string;
  messages: Array<Message>;
  listRef: RefObject<FlashListRef<Message> | null>;
  listContainerRef: RefObject<View | null>;
  listHeaderRef: RefObject<View | null>;
  bottomInset: number;
}

const CARD_TOP_MARGIN = 8;
const MIN_CORRECTION = 2;
const CORRECTION_LIMIT = 120;
const CORRECTION_DELAY = 700;
const KEYBOARD_CORRECTION_LIMIT = 240;
const KEYBOARD_CORRECTION_DELAY = 300;

// NOTE: A question waits only so long for an answer, so its card has to be brought into view even when the
// person scrolled away. It takes two steps. When the question arrives, the scroll view itself jumps to the end
// of its content (the list's own `scrollToEnd` and `scrollToIndex` did not move the list on a device from far
// above), which mounts the message: a message that is not mounted has no card to measure. Then the returned
// function, meant for the `onLayout` of the card, scrolls to the card once it has been laid out. The height of
// the message the list reports does not change when the card appears, so only the card itself can tell its size.
export function useScrollToElicitation({
  chatId,
  messages,
  listRef,
  listContainerRef,
  listHeaderRef,
  bottomInset,
}: UseScrollToElicitationParams): (interactionId: string, card: View | null) => void {
  const interactionId = useSelector(
    () => elicitationState$.pending.get().find((elicitation) => elicitation.chatId === chatId)?.interactionId,
  );
  const scrolledInteractionIdRef = useRef<string | undefined>(undefined);
  const correctionTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const cardRef = useRef<View | null>(null);
  // NOTE: Kept in a ref so that the returned function stays the same while the keyboard opens and closes.
  const keyboardHeightRef = useRef(0);
  keyboardHeightRef.current = useKeyboardState((state) => state.height);

  // NOTE: The second scroll must not touch a card that is gone or a list the person is leaving.
  useEffect(() => () => clearTimeout(correctionTimeoutRef.current), []);

  // NOTE: Runs only when another question takes the first place, not when the messages change.
  useEffect(() => {
    clearTimeout(correctionTimeoutRef.current);
    cardRef.current = null;

    const messageId = elicitationState$.pending.peek().find((elicitation) => elicitation.chatId === chatId)?.messageId;
    const index = messages.findIndex((message) => message.id === messageId);

    if (interactionId === undefined || index === -1) {
      return;
    }

    if (index === messages.length - 1) {
      listRef.current?.getNativeScrollRef()?.scrollToEnd({ animated: false });
    } else {
      listRef.current?.scrollToIndex({ index, viewPosition: 1, viewOffset: bottomInset, animated: false });
    }
  }, [interactionId]);

  // NOTE: The position of the card in the content of the list is its distance to the empty header of the list,
  // which does not depend on where the list is scrolled and so needs no scroll offset: the offset the list reports
  // is late right after a jump. A card that fits above the composer is brought in with its bottom edge above the
  // composer; a taller one is aligned by its top, so the title shows and the fields are reached by scrolling.
  // `maxCorrection` is the farthest the list may be from its target to be moved again.
  const scrollToCard = useCallback(
    (card: View | null, maxCorrection: number): void => {
      listContainerRef.current?.measureInWindow((_listX, listY, _listWidth, listHeight) => {
        listHeaderRef.current?.measureInWindow((_headerX, headerY) => {
          card?.measureInWindow((_cardX, cardY, _cardWidth, cardHeight) => {
            const cardTop = cardY - headerY;
            const visibleHeight = listHeight - keyboardHeightRef.current - bottomInset - CARD_TOP_MARGIN;
            const offset = Math.max(
              0,
              cardHeight > visibleHeight ? cardTop - CARD_TOP_MARGIN : cardTop + cardHeight - visibleHeight,
            );
            const distance = Math.abs(offset - (listY - headerY));

            if (distance > MIN_CORRECTION && distance < maxCorrection) {
              listRef.current?.scrollToOffset({ offset, animated: true });
            }
          });
        });
      });
    },
    [listRef, listContainerRef, listHeaderRef, bottomInset],
  );

  // NOTE: When the keyboard of a field in the card closes, the list does not come back to where it was before the
  // keyboard opened, and the buttons of the card stay under the composer. A card that is near its place is brought
  // back; one the person scrolled far away from is left alone. The delay lets the keyboard height reach zero first.
  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const subscription = KeyboardEvents.addListener('keyboardDidHide', () => {
      timeout = setTimeout(() => scrollToCard(cardRef.current, KEYBOARD_CORRECTION_LIMIT), KEYBOARD_CORRECTION_DELAY);
    });

    return () => {
      subscription.remove();
      clearTimeout(timeout);
    };
  }, [scrollToCard]);

  // NOTE: Items the list has not laid out yet are measured while it scrolls, and the content they change moves
  // the card under a scroll whose target is already set: on a device the card stopped 44 dp past its place. So
  // the card is measured and scrolled to once more when the first scroll is over.
  return useCallback(
    (cardInteractionId: string, card: View | null): void => {
      if (scrolledInteractionIdRef.current === cardInteractionId) {
        return;
      }

      scrolledInteractionIdRef.current = cardInteractionId;
      cardRef.current = card;
      scrollToCard(card, Infinity);
      clearTimeout(correctionTimeoutRef.current);
      correctionTimeoutRef.current = setTimeout(() => scrollToCard(card, CORRECTION_LIMIT), CORRECTION_DELAY);
    },
    [scrollToCard],
  );
}
