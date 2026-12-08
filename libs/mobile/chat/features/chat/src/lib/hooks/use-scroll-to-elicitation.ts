import { useSelector } from '@legendapp/state/react';
import { FlashListRef } from '@shopify/flash-list';
import { RefObject, useEffect } from 'react';
import { elicitationState$, Message } from '@open-webui-react-native/shared/data-access/api';

interface UseScrollToElicitationParams {
  chatId: string;
  messages: Array<Message>;
  listRef: RefObject<FlashListRef<Message> | null>;
}

// NOTE: A person who scrolled up stopped the list from following new content, and a question waits
// only so long for an answer, so its card has to be brought into view.
export function useScrollToElicitation({ chatId, messages, listRef }: UseScrollToElicitationParams): void {
  const messageId = useSelector(
    () => elicitationState$.pending.get().find((elicitation) => elicitation.chatId === chatId)?.messageId,
  );

  useEffect(() => {
    const index = messages.findIndex((message) => message.id === messageId);

    if (index === -1) {
      return;
    }

    // The card is laid out after this render, so the scroll waits for the next frame.
    const frame = requestAnimationFrame(() =>
      listRef.current?.scrollToIndex({ index, viewOffset: 20, animated: true }),
    );

    return () => cancelAnimationFrame(frame);
  }, [messageId]);
}
