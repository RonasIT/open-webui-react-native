import { useSelector } from '@legendapp/state/react';
import { FlashList } from '@shopify/flash-list';
import { useLocalSearchParams } from 'expo-router';
import { delay } from 'lodash-es';
import React, { ReactElement, useCallback, useRef } from 'react';
import {
  GestureResponderEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollViewProps,
  View as RNView,
} from 'react-native';
import { useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AiMessageActions } from '@open-webui-react-native/mobile/chat/features/ai-message-actions';
import { useManageMessageSiblings } from '@open-webui-react-native/mobile/chat/features/use-manage-messages-siblings';
import { UserMessageActions } from '@open-webui-react-native/mobile/chat/features/user-message-actions';
import { useSetSelectedModel } from '@open-webui-react-native/mobile/shared/features/use-set-selected-model';
import { AppFlashList, AppKeyboardChatScrollView, View } from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import { ChatScreenParams } from '@open-webui-react-native/mobile/shared/utils/navigation';
import {
  Chat,
  chatApi,
  History as ChatHistory,
  Message,
  patchChatQueryData,
  prepareCompleteChatPayload,
} from '@open-webui-react-native/shared/data-access/api';
import { appState$ } from '@open-webui-react-native/shared/data-access/app-state';
import { Role } from '@open-webui-react-native/shared/data-access/common';
import { socketService } from '@open-webui-react-native/shared/data-access/websocket';
import { useScrollToElicitation } from '../../hooks';
import { isSkeletonMessage } from '../../utils';
import { ChatAiMessage } from '../ai-message';
import { ChatBottomButton } from '../chat-bottom-button';
import { ChatUserMessage } from '../user-message';

interface ChatMessagesListProps {
  chatId: string;
  isMessagesListLoaded: boolean;
  onLayout: () => void;
  isInputFocusing: boolean;
  onEditPress: (messageId: string, content: string) => void;
  onSuggestPress: (messageId: string) => void;
  onTryAgain: (messageId: string) => void;
  onAddDetails: (messageId: string) => void;
  onMoreConcise: (messageId: string) => void;
  onFollowUpPress: (text: string) => void;
  isResponseGenerating: boolean;
  canDeleteMessages: boolean;
  history?: ChatHistory;
  messages?: Array<Message>;
  editingMessageId?: string;
}

export default function ChatMessagesList({
  chatId,
  history,
  messages = [],
  isMessagesListLoaded = false,
  onLayout,
  isInputFocusing,
  onEditPress,
  onSuggestPress,
  onTryAgain,
  onAddDetails,
  onMoreConcise,
  editingMessageId,
  onFollowUpPress,
  isResponseGenerating,
  canDeleteMessages,
}: ChatMessagesListProps): ReactElement {
  const listRef = useRef<React.ComponentRef<typeof FlashList<Message>>>(null);
  const listContainerRef = useRef<RNView>(null);
  const listHeaderRef = useRef<RNView>(null);
  const isScrollToBottomAvailable = useRef(false);
  const isScrollToBottomAvailableTimeout = useRef<NodeJS.Timeout | null | number>(null); //NOTE: number needs to fix pipeline lint error
  const isScrollToBottomVisible = useSharedValue(0);
  const previousScrollY = useRef(0);
  const shouldAutoscrollToBottomRef = useRef(true);
  const previousTouchY = useRef(0);

  const { bottom } = useSafeAreaInsets();
  const listBottomInset = bottom + 120;
  const isOfflineMode = useSelector(appState$.isOfflineMode);

  const { showPreviousSibling, showNextSibling, getSiblingsInfo } = useManageMessageSiblings(chatId, history);
  const { mutate: completeChat } = chatApi.useCompleteChat();
  const { id }: ChatScreenParams = useLocalSearchParams();
  const { modelId } = useSetSelectedModel(id);

  const handleElicitationCardLayout = useScrollToElicitation({
    chatId,
    messages,
    listRef,
    listContainerRef,
    listHeaderRef,
    bottomInset: listBottomInset,
  });

  const renderScrollComponent = useCallback((props: ScrollViewProps) => <AppKeyboardChatScrollView {...props} />, []);

  const handleContentSizeChange = (): void => {
    //NOTE: Needs to wait until the initial scroll to the bottom or content generation finished and not show the ChatBottomButton before
    isScrollToBottomAvailable.current = false;

    if (isScrollToBottomAvailableTimeout.current) {
      clearTimeout(isScrollToBottomAvailableTimeout.current);
    }
    isScrollToBottomAvailableTimeout.current = setTimeout(() => {
      isScrollToBottomAvailable.current = true;
    }, 500);

    if (shouldAutoscrollToBottomRef.current) {
      requestAnimationFrame(() => {
        listRef.current?.scrollToEnd({ animated: true });
      });
    }

    if (!isMessagesListLoaded && listRef.current && messages?.length > 0) {
      delay(() => {
        listRef.current?.scrollToEnd({ animated: false });
        delay(onLayout, 125);
      }, 125);
    }
  };

  const animateScrollToBottom = (value: number): void => {
    isScrollToBottomVisible.value = withTiming(value, { duration: 200 });
  };

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>): void => {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    const scrollY = contentOffset.y;
    const contentHeight = contentSize.height;
    const containerHeight = layoutMeasurement.height;

    const isScrollingUp = scrollY < previousScrollY.current;
    previousScrollY.current = scrollY;

    //NOTE: The indent of 100 is needed to display the button not immediately when we start scrolling,
    //but when a small distance has been scrolled.
    const isNearBottom = scrollY + containerHeight >= contentHeight - 100;

    if (!isResponseGenerating) {
      shouldAutoscrollToBottomRef.current = isNearBottom;
    }

    if (isNearBottom || isScrollingUp) {
      animateScrollToBottom(0);
    } else if (isScrollToBottomAvailable.current && !isInputFocusing) {
      animateScrollToBottom(1);
    }
  };

  const scrollToBottom = (): void => {
    //NOTE: Needs to hide scroll to bottom button to avoid its jumping while scrolling to bottom
    animateScrollToBottom(0);
    isScrollToBottomAvailable.current = false;

    delay(() => {
      isScrollToBottomAvailable.current = true;
    }, 1000);

    listRef.current?.scrollToEnd({ animated: true });
  };

  const handleEditPress = (index: number, messageId: string, content: string): void => {
    onEditPress(messageId, content);
    delay(() => {
      listRef.current?.scrollToIndex({
        index: index,
        viewOffset: 20,
        animated: true,
      });
    }, 500);
  };

  const handleContinueResponsePress = (messageId: string): void => {
    if (!modelId) return;

    patchChatQueryData(chatId, {
      chat: {
        history: {
          messages: {
            [messageId]: {
              done: false,
            },
          },
        },
      } as Chat,
    });

    // NOTE: The backend links the (existing) assistant message's parentId from `user_message`.
    // Passing the parent user turn + `assistantMessageId` keeps that link intact — otherwise the
    // backend nulls parentId and the user message drops out of the rendered branch.
    const assistantMessage = history?.messages[messageId];
    const userMessage = assistantMessage?.parentId ? history?.messages[assistantMessage.parentId] : undefined;

    const completePayload = prepareCompleteChatPayload({
      chatId,
      messages,
      messageId,
      sessionId: socketService.socketSessionId,
      model: modelId,
      userMessage,
      assistantMessageId: messageId,
    });
    completeChat(completePayload);
  };

  const handleFollowUpPress = (text: string): void => {
    onFollowUpPress(text);
  };

  const handleTouchStart = (e: GestureResponderEvent): void => {
    if (!isResponseGenerating) return;

    shouldAutoscrollToBottomRef.current = false;
    previousTouchY.current = e.nativeEvent.pageY;
  };

  const handleTouchMove = (e: GestureResponderEvent): void => {
    if (!isResponseGenerating) return;

    const { pageY } = e.nativeEvent;
    const deltaY = pageY - previousTouchY.current;

    previousTouchY.current = pageY;
    shouldAutoscrollToBottomRef.current = deltaY < 0;
  };

  const renderItem = useCallback(
    ({ item, index }: { item: Message; index: number }) => {
      const message = history?.messages[item.id];
      if (!message) return null;

      const lastAssistantMessageInUIList = [...messages]
        .reverse()
        .find((m) => history?.messages[m.id]?.role === Role.ASSISTANT);

      const isLast = item.id === lastAssistantMessageInUIList?.id;
      // NOTE: Offline nothing is streaming, so an empty reply is an interrupted one, not a pending one.
      const isSkeleton = !isOfflineMode && isSkeletonMessage(message);
      // NOTE: Same rules as the web client: a reply can be deleted only while it has other versions,
      // the first message of the chat too.
      const canDelete =
        canDeleteMessages && ((item.role === Role.USER && index > 0) || getSiblingsInfo(message).hasSiblings);

      return item.role === Role.ASSISTANT ? (
        <AiMessageActions
          chatId={chatId}
          message={message}
          onEditPress={onEditPress}
          onSuggestPress={onSuggestPress}
          onContinueResponsePress={handleContinueResponsePress}
          onTryAgain={onTryAgain}
          onAddDetails={onAddDetails}
          onMoreConcise={onMoreConcise}
          isResponseGenerating={isResponseGenerating}
          isSkeleton={isSkeleton}
          canDelete={canDelete}
          isLast={isLast}>
          <ChatAiMessage
            message={message}
            chatId={chatId}
            onEditPress={() => handleEditPress(index, message.id, message.content)}
            isEditing={editingMessageId === item.id}
            onPreviousSibling={showPreviousSibling}
            onNextSibling={showNextSibling}
            getSiblingsInfo={getSiblingsInfo}
            isLast={isLast}
            onFollowUpPress={handleFollowUpPress}
            isResponseGenerating={isResponseGenerating}
            isSkeleton={isSkeleton}
            onElicitationCardLayout={handleElicitationCardLayout}
          />
        </AiMessageActions>
      ) : (
        <UserMessageActions
          chatId={chatId}
          message={message}
          onEditPress={() => handleEditPress(index, message.id, message.content)}
          isResponseGenerating={isResponseGenerating}
          canDelete={canDelete}>
          <ChatUserMessage
            message={message}
            isEditing={editingMessageId === item.id}
            onPreviousSibling={showPreviousSibling}
            onNextSibling={showNextSibling}
            getSiblingsInfo={getSiblingsInfo}
          />
        </UserMessageActions>
      );
    },
    [
      chatId,
      history,
      onEditPress,
      editingMessageId,
      showPreviousSibling,
      showNextSibling,
      getSiblingsInfo,
      modelId,
      onSuggestPress,
      onTryAgain,
      onAddDetails,
      onMoreConcise,
      isResponseGenerating,
      isOfflineMode,
      canDeleteMessages,
      handleElicitationCardLayout,
    ],
  );

  return (
    <View ref={listContainerRef} className='relative flex-1'>
      <AppFlashList<Message>
        ref={listRef}
        contentContainerClassName='px-16'
        contentContainerStyle={{ paddingBottom: listBottomInset }}
        showsVerticalScrollIndicator={false}
        // NOTE: Without it the first tap on a button of a card, such as "Submit", only closes the keyboard.
        keyboardShouldPersistTaps='handled'
        drawDistance={1500} //NOTE: Needs to avoid image jumping (while rerendering) when scrolling
        keyExtractor={(item) => item.id}
        getItemType={(item) => item.role}
        ItemSeparatorComponent={() => <View className='h-20' />}
        data={messages}
        ListHeaderComponent={<View ref={listHeaderRef} collapsable={false} />}
        renderItem={renderItem}
        maintainVisibleContentPosition={{
          startRenderingFromBottom: true,
        }}
        renderScrollComponent={renderScrollComponent}
        onContentSizeChange={handleContentSizeChange}
        onScroll={handleScroll}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        scrollEventThrottle={16}
      />
      <ChatBottomButton isVisible={isScrollToBottomVisible} onPress={scrollToBottom} />
    </View>
  );
}
