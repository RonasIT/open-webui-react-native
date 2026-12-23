import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { useSelector } from '@legendapp/state/react';
import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { ForwardedRef, ReactElement, ReactNode, useEffect, useImperativeHandle, useRef, useState } from 'react';
import Modal, { ModalProps } from 'react-native-modal';
import { useCreateNewChat } from '@open-webui-react-native/mobile/chat/features/use-create-new-chat';
import { useSendMessage } from '@open-webui-react-native/mobile/chat/features/use-send-message';
import {
  imagePickerService,
  ImagePickerSource,
} from '@open-webui-react-native/mobile/shared/data-access/image-picker-service';
import { speechStreamingService } from '@open-webui-react-native/mobile/shared/data-access/speech-streaming-service';
import { useDictateMode } from '@open-webui-react-native/mobile/shared/features/use-dictate-mode';
import { colors, useColorScheme } from '@open-webui-react-native/mobile/shared/ui/styles';
import {
  AppPressable,
  AppSafeAreaView,
  AppText,
  AppToast,
  IconButton,
  View,
} from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import {
  ChatGenerationOption,
  chatApi,
  isTemporaryChatId,
  tasksApi,
} from '@open-webui-react-native/shared/data-access/api';
import { appState$ } from '@open-webui-react-native/shared/data-access/app-state';
import { ImageData as ChatImageData } from '@open-webui-react-native/shared/data-access/common';
import { showOfflineToast } from '@open-webui-react-native/shared/features/network';
import { parseResponseMessageContent } from '@open-webui-react-native/shared/utils/strings';
import { ImageSourceSheet, Loader, SpeechListener } from './components';
import { voiceModeModalConfig } from './config';
import { voiceModeState$ } from './state';
import { VoiceModePresentParams } from './types';

export type VoiceModeModalMethods = {
  present: (params: VoiceModePresentParams) => Promise<void>;
  close: () => Promise<void>;
};

export type VoiceModeModalRef = ForwardedRef<VoiceModeModalMethods>;

export interface VoiceModeModalProps extends Partial<ModalProps> {
  onChatCreated?: (id: string) => void;
  // NOTE: A sheet of the chat screen sits under this modal, which covers the whole screen, so a sheet the person
  // must answer (an MCP question) has to be drawn inside it. `chatId` is the chat voice mode talks in; none yet for
  // a new chat until it is created.
  renderOverlay?: (params: { chatId?: string }) => ReactNode;
  ref?: VoiceModeModalRef;
}

const { meteringSilenceThreshold, meteringSilenceDuration } = voiceModeModalConfig;

export function VoiceModeModal({ onChatCreated, renderOverlay, ref, ...props }: VoiceModeModalProps): ReactElement {
  const translate = useTranslation('CHAT.VOICE_MODE_MODAL');
  const { isDarkColorScheme } = useColorScheme();

  const silenceTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingImageRef = useRef<ChatImageData | null>(null);
  const shouldResumeListeningRef = useRef(false);
  const isVisibleRef = useRef(false);

  const isVisible = useSelector(voiceModeState$.isVisible);
  const isOfflineMode = useSelector(appState$.isOfflineMode);

  const [isUserSpeaking, setIsUserSpeaking] = useState(false);
  const [isAiSpeaking, setIsAiSpeaking] = useState(false);

  const [isWaitingNewMessage, setIsWaitingNewMessage] = useState(false);
  const [isReceivingNewMessage, setIsReceivingNewMessage] = useState(false);

  const [chatId, setChatId] = useState<string | undefined>(undefined);
  const [modelId, setModelId] = useState<string>('');
  const [terminalId, setTerminalId] = useState<string>();

  const chatIdRef = useRef(chatId);
  const modelIdRef = useRef(modelId);
  chatIdRef.current = chatId;
  modelIdRef.current = modelId;

  const handleChatCreated = (id: string): void => {
    if (isVisible) {
      setChatId(id);
      onChatCreated?.(id);
    }
  };

  // NOTE: Temporary chats are never persisted, so there's nothing to fetch — read the client-seeded cache only.
  const { data: chat, isLoading } = chatApi.useGet(chatId as string, {
    enabled: !!chatId && !isTemporaryChatId(chatId),
  });
  const { sendMessage, isLoading: isSending } = useSendMessage({ chatData: chat, terminalId });
  const { startChatCreation, isLoading: isCreating } = useCreateNewChat({ onSuccess: handleChatCreated, terminalId });
  const { mutate: stopChatTasks } = tasksApi.useStopChatTasks();

  const sendMessageRef = useRef(sendMessage);
  const startChatCreationRef = useRef(startChatCreation);
  sendMessageRef.current = sendMessage;
  startChatCreationRef.current = startChatCreation;

  const {
    isRecording,
    isTranscribing,
    startSpeechRecording,
    pauseSpeechRecording,
    stopSpeechRecording,
    completeSpeechRecording,
    hasPausedSpeech,
    metering,
  } = useDictateMode({
    updateIntervalMillis: 100,
    speechThreshold: meteringSilenceThreshold,
    onCompleteRecording: (text: string) => {
      if (text.trim().length) {
        const attachedImages = pendingImageRef.current ? [pendingImageRef.current] : undefined;
        pendingImageRef.current = null;

        const send = chatIdRef.current ? sendMessageRef.current : startChatCreationRef.current;
        send(text, modelIdRef.current, [ChatGenerationOption.VOICE], undefined, attachedImages);

        speechStreamingService.resumeContentSpeaking();
        setIsWaitingNewMessage(true);
      } else if (isVisibleRef.current) {
        startSpeechRecording();
      } else {
        pendingImageRef.current = null;
      }
    },
  });

  const newMessage = chat?.chat.history.messages[chat.chat.history.currentId];
  const isThinking =
    isCreating || isSending || isLoading || isTranscribing || isWaitingNewMessage || isReceivingNewMessage;

  const close = async (): Promise<void> => {
    isVisibleRef.current = false;
    // NOTE: Stop TTS immediately; isStopped is set sync so late handleContent/speakText no-ops
    const stopSpeakingPromise = speechStreamingService.stopContentSpeaking();
    speechStreamingService.clearListeners();
    clearSilenceTimeout();

    // NOTE: Transcription in flight still sends; the photo has to leave with that text
    if (!isTranscribing) {
      pendingImageRef.current = null;
    }
    shouldResumeListeningRef.current = false;
    setIsUserSpeaking(false);
    setIsAiSpeaking(false);
    setIsWaitingNewMessage(false);
    setIsReceivingNewMessage(false);
    voiceModeState$.isVisible.set(false);
    await stopSpeakingPromise;
    await stopSpeechRecording();
  };

  useImperativeHandle(
    ref,
    () => ({
      present: async ({ chatId, modelId, terminalId }: VoiceModePresentParams): Promise<void> => {
        pendingImageRef.current = null;
        isVisibleRef.current = true;
        // NOTE: If chat exists, we get its ID
        setChatId(chatId);
        setModelId(modelId);
        setTerminalId(terminalId);
        // NOTE: A message may be read aloud from its actions, the mic must not pick it up
        await speechStreamingService.stopContentSpeaking();
        const hasStarted = await startSpeechRecording();

        if (!hasStarted) {
          isVisibleRef.current = false;

          return;
        }

        voiceModeState$.isVisible.set(true);
      },
      close,
    }),
    [],
  );

  // NOTE: Pause on open, otherwise silence detection sends the phrase while the user picks a source
  const handleImageSheetOpen = async (): Promise<void> => {
    shouldResumeListeningRef.current = true;
    clearSilenceTimeout();
    setIsUserSpeaking(false);
    await pauseSpeechRecording();
  };

  // NOTE: The camera can keep the audio session. A failed restart still sends the cut-off phrase with the photo
  const resumeListening = async (): Promise<void> => {
    try {
      const hasStarted = await startSpeechRecording();

      if (!hasStarted) {
        await completeSpeechRecording();
      }
    } catch {
      await completeSpeechRecording();
    }
  };

  const handleImageSheetDismiss = async (): Promise<void> => {
    if (shouldResumeListeningRef.current) {
      shouldResumeListeningRef.current = false;
      await resumeListening();
    }
  };

  const handlePickImage = async (source: ImagePickerSource): Promise<void> => {
    // NOTE: Take the flag so the sheet's onDismiss doesn't resume listening while the picker is open
    const shouldResumeListening = shouldResumeListeningRef.current;
    shouldResumeListeningRef.current = false;

    try {
      const image = await imagePickerService.getImage(source);
      const asset = image?.assets?.[0];

      if (asset?.base64) {
        pendingImageRef.current = { uri: asset.uri, base64: asset.base64, mimeType: asset.mimeType };
      }
    } finally {
      if (shouldResumeListening) {
        await resumeListening();
      }
    }
  };

  const handleInterrupt = async (): Promise<void> => {
    // NOTE: Stop the generation too, otherwise the old reply keeps streaming into the chat
    if (chat && newMessage && !newMessage.done) {
      stopChatTasks({ chatId: chat.id, lastMessageId: chat.chat.history.currentId });
    }

    setIsAiSpeaking(false);
    setIsWaitingNewMessage(false);
    setIsReceivingNewMessage(false);
    await speechStreamingService.stopContentSpeaking();
    await startSpeechRecording();
  };

  const clearSilenceTimeout = (): void => {
    if (silenceTimeout.current) {
      clearTimeout(silenceTimeout.current);
      silenceTimeout.current = null;
    }
  };

  const startSilenceTimeout = (): void => {
    if (silenceTimeout.current) {
      return;
    }

    silenceTimeout.current = setTimeout(() => {
      void (async () => {
        setIsUserSpeaking(false);
        await completeSpeechRecording();
      })();
    }, meteringSilenceDuration);
  };

  // NOTE: Voice mode needs the network for transcription and replies, so it can't wait out a lost connection.
  useEffect(() => {
    if (isVisible && isOfflineMode) {
      showOfflineToast();
      void close();
    }
  }, [isVisible, isOfflineMode]);

  useEffect(() => {
    if (isVisible) {
      speechStreamingService.onSpeakingStart(() => {
        setIsAiSpeaking(true);
      });
      speechStreamingService.onSpeakingEnd(async () => {
        const hasStarted = await startSpeechRecording();

        // NOTE: A rejection used to skip this. Clearing it anyway left the screen saying it was listening.
        if (hasStarted) {
          setIsAiSpeaking(false);
        }
      });
    } else {
      speechStreamingService.clearListeners();
    }
  }, [isVisible]);

  // NOTE: The in-app purchases provider reads this to keep the one-time support sheet from
  // presenting underneath this modal — hidden behind it, yet already marked as shown.
  useEffect(() => {
    appState$.isVoiceModeOpen.set(isVisible);

    return () => {
      appState$.isVoiceModeOpen.set(false);
    };
  }, [isVisible]);

  useEffect(() => {
    if (!isVisible) {
      return;
    }

    // NOTE: Same text as on screen: older Open WebUI versions keep reasoning and tool calls in it as `<details>`.
    const answerText = parseResponseMessageContent(newMessage?.content ?? '').messageContent;

    if (isWaitingNewMessage && newMessage) {
      if (!newMessage.done) {
        // NOTE: Start receiving a new message via WebSocket
        setIsWaitingNewMessage(false);
        setIsReceivingNewMessage(true);
        speechStreamingService.handleContent(answerText);
      } else if (answerText) {
        // NOTE: Reply already finished before streaming subscription (common on create-chat)
        setIsWaitingNewMessage(false);
        speechStreamingService.handleContent(answerText, true);
      }
    }

    if (isReceivingNewMessage && newMessage) {
      speechStreamingService.handleContent(answerText, newMessage.done);

      if (newMessage.done) {
        setIsReceivingNewMessage(false);
      }
    }
  }, [isVisible, isWaitingNewMessage, isReceivingNewMessage, newMessage?.content.length, newMessage?.done]);

  useEffect(() => {
    if (!isVisible || metering === undefined) {
      return;
    }

    if (metering > meteringSilenceThreshold) {
      if (!isUserSpeaking) {
        setIsUserSpeaking(true);
      }
      clearSilenceTimeout();
    } else if (metering < meteringSilenceThreshold && (isUserSpeaking || hasPausedSpeech)) {
      // NOTE: A paused phrase counts as still going, so silence completes it without new speech
      startSilenceTimeout();
    }
  }, [isVisible, metering, isUserSpeaking, hasPausedSpeech]);

  return (
    <Modal
      isVisible={isVisible}
      hideModalContentWhileAnimating={true}
      backdropColor={isDarkColorScheme ? colors.darkBackgroundPrimary : colors.backgroundPrimary}
      backdropOpacity={1}
      backdropTransitionOutTiming={1}
      animationOutTiming={1}
      animationIn='fadeIn'
      style={{ overflow: 'hidden', margin: 0 }}
      {...props}>
      <BottomSheetModalProvider>
        <View className='flex-1 bg-background-primary'>
          <AppSafeAreaView edges={['bottom']} className='flex-1'>
            <AppPressable
              onPress={handleInterrupt}
              disabled={!isAiSpeaking}
              className='flex-1 items-center justify-center px-24'>
              {isThinking || isAiSpeaking ? <Loader /> : <SpeechListener metering={metering} />}
            </AppPressable>
            <View className='flex-row justify-between items-center p-24'>
              <ImageSourceSheet
                isTriggerDisabled={!isRecording}
                onTriggerPress={handleImageSheetOpen}
                onSelectSource={handlePickImage}
                onDismiss={handleImageSheetDismiss}
              />
              <AppPressable
                onPress={handleInterrupt}
                disabled={!isAiSpeaking}
                hitSlop={8}>
                <AppText className='text-sm-sm sm:text-sm'>
                  {isAiSpeaking
                    ? translate('TEXT_TAP_TO_INTERRUPT')
                    : isThinking
                      ? translate('TEXT_THINKING')
                      : translate('TEXT_LISTENING')}
                </AppText>
              </AppPressable>
              <IconButton
                iconName='close'
                onPress={close}
                className='w-40 h-40 bg-background-secondary rounded-full' />
            </View>
          </AppSafeAreaView>
        </View>
        {renderOverlay?.({ chatId })}
      </BottomSheetModalProvider>
      <AppToast />
    </Modal>
  );
}
