import { observable } from '@legendapp/state';
import { i18n } from '@ronas-it/react-native-common-modules/i18n';
import * as Sentry from '@sentry/react-native';
import { isAxiosError } from 'axios';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { File, Paths } from 'expo-file-system';
import * as Speech from 'expo-speech';
import {
  AIModel,
  appConfigurationApiConfig,
  audioService,
  Configuration,
  CreateSpeechRequest,
  modelsApiConfig,
  TtsSplitOn,
  UserSettings,
  usersApiConfig,
  UserTtsEngine,
} from '@open-webui-react-native/shared/data-access/api';
import { appState$ } from '@open-webui-react-native/shared/data-access/app-state';
import { queryClient } from '@open-webui-react-native/shared/data-access/query-client';
import { ToastService } from '@open-webui-react-native/shared/utils/toast-service';
import { SpeechStreamingServiceEvent } from './enums';
import { getServerSpeechParts } from './get-server-speech-parts';
import { prepareSpeakableText } from './prepare-speakable-text';
import { canResolveStreamedSpeechLanguage, resolveSpeechLanguage } from './resolve-speech-language';
import { splitSpeechText } from './split-speech-text';

const textBreakpoints = ['.', '।', '!', '?', ',', ';', ':', '-'];
const fallbackLanguage = 'en-US';

type SpeechQueueItem = {
  text: string;
  isFinal: boolean;
};

class SpeechStreamingService {
  // NOTE: Message read aloud from its actions; null while idle or in voice mode
  public speakingMessageId$ = observable<string | null>(null);
  private spokenText: string;
  private isStopped: boolean;
  private speechGeneration: number;
  private queue: Array<SpeechQueueItem>;
  private isProcessingQueue: boolean;
  private listeners: Map<string, Array<(...args: Array<any>) => void>> = new Map();
  // NOTE: Requested language code, e.g. 'de'
  private language: string;
  // NOTE: Only the app locale is known, so the text's script may pick a better language
  private shouldDetectLanguage: boolean;
  // NOTE: Voice tag picked for the current reply, e.g. 'de-DE'
  private voiceLanguage?: string;
  private voices?: Array<Speech.Voice>;
  private stopServerAudio?: () => void;
  // NOTE: Aborts the speech request in flight, so a reply stopped or replaced gets no api-client toast
  private abortServerSpeech?: () => void;

  constructor() {
    this.spokenText = '';
    this.isStopped = true;
    this.speechGeneration = 0;
    this.queue = [];
    this.isProcessingQueue = false;
    this.language = fallbackLanguage;
    this.shouldDetectLanguage = false;
  }

  public onSpeakingStart(callback: () => void): () => void {
    return this.addEventListener(SpeechStreamingServiceEvent.SPEAKING_START, callback);
  }

  public onSpeakingEnd(callback: () => void): () => void {
    return this.addEventListener(SpeechStreamingServiceEvent.SPEAKING_END, callback);
  }

  public resumeContentSpeaking = (): void => {
    // NOTE: The STT language is the user's explicit choice and is never overridden
    const sttLanguage = queryClient.getQueryData<UserSettings>(usersApiConfig.getUserSettingsQueryKey)?.ui?.audio?.stt
      ?.language;

    this.language = sttLanguage || appState$.locale.peek();
    this.shouldDetectLanguage = !sttLanguage;
    this.voiceLanguage = undefined;
    this.isStopped = false;
    this.spokenText = '';
    this.queue = [];
  };

  public stopContentSpeaking = async (): Promise<void> => {
    // NOTE: Bump generation before await so in-flight onDone / queue work becomes stale
    this.speechGeneration += 1;
    this.isStopped = true;
    this.speakingMessageId$.set(null);
    this.spokenText = '';
    this.queue = [];
    this.stopServerAudio?.();
    this.abortServerSpeech?.();
    await Speech.stop();
    this.isProcessingQueue = false;
  };

  public speakMessage = async (messageId: string, text: string, modelId: string): Promise<void> => {
    const stopPromise = this.stopContentSpeaking();
    const generation = this.speechGeneration;
    await stopPromise;

    // NOTE: Another message or a stop came in while the previous speech was stopping
    if (generation !== this.speechGeneration) {
      return;
    }

    this.resumeContentSpeaking();
    this.speakingMessageId$.set(messageId);

    const tts = queryClient.getQueryData<Configuration>(appConfigurationApiConfig.getConfigQueryKey)?.audio?.tts;

    if (tts?.engine) {
      await this.speakWithServer(text, this.getServerVoice(modelId, tts.voice), tts.splitOn, generation);

      return;
    }

    this.handleContent(text, true);
  };

  public handleContent(text: string, isDone?: boolean): void {
    if (this.isStopped) {
      return;
    }

    // NOTE: Speak cleaned markdown; cursor tracks speakable length
    const speakableText = prepareSpeakableText(text, { holdIncomplete: !isDone });

    if (this.shouldDetectLanguage) {
      // NOTE: Streamed replies start with short segments, so the voice waits for enough text to pick its language
      if (!isDone && !canResolveStreamedSpeechLanguage(speakableText, this.language)) {
        return;
      }

      this.language = resolveSpeechLanguage(speakableText, this.language);
      this.shouldDetectLanguage = false;
    }

    const unspokenText = speakableText.slice(this.spokenText.length);

    let textToSpeak = '';

    if (isDone) {
      // NOTE: Flush all leftover speakable text when the message is complete
      textToSpeak = unspokenText;
    } else {
      // NOTE: Separate text by breakpoints to make streaming speech more natural
      for (let i = unspokenText.length - 1; i >= 0; i--) {
        if (textBreakpoints.includes(unspokenText[i])) {
          textToSpeak = unspokenText.slice(0, i + 1);
          break;
        }
      }
    }

    if (textToSpeak.trim()) {
      if (this.spokenText.length === 0) {
        this.emit(SpeechStreamingServiceEvent.SPEAKING_START);
      }

      this.spokenText = this.spokenText + textToSpeak;
      this.enqueue({ text: textToSpeak, isFinal: !!isDone });

      return;
    }

    if (isDone) {
      // NOTE: All speakable text was already queued; emit end after the speech queue drains
      this.enqueue({ text: '', isFinal: true });
    }
  }

  public clearListeners(): void {
    this.listeners.clear();
  }

  private enqueue(item: SpeechQueueItem): void {
    if (this.isStopped) {
      return;
    }

    this.queue.push(item);
    void this.processQueue();
  }

  private processQueue = async (): Promise<void> => {
    if (this.isProcessingQueue) {
      return;
    }

    this.isProcessingQueue = true;
    const generation = this.speechGeneration;

    try {
      while (this.queue.length > 0) {
        if (this.isStopped || generation !== this.speechGeneration) {
          break;
        }

        const item = this.queue.shift();

        if (!item) {
          break;
        }

        if (item.text.trim()) {
          await this.speakSegment(item.text, generation);
        }

        if (this.isStopped || generation !== this.speechGeneration) {
          break;
        }

        if (item.isFinal) {
          this.emit(SpeechStreamingServiceEvent.SPEAKING_END);
          this.spokenText = '';
          this.speakingMessageId$.set(null);
        }
      }
    } finally {
      if (generation === this.speechGeneration) {
        this.isProcessingQueue = false;
      }
    }
  };

  private speakSegment = async (text: string, generation: number): Promise<void> => {
    if (this.isStopped || generation !== this.speechGeneration) {
      return;
    }

    // NOTE: Need to set audio mode to allow speech in silent mode on iOS
    await setAudioModeAsync({
      playsInSilentMode: true,
    });

    if (!this.voiceLanguage) {
      this.voiceLanguage = await this.getVoiceLanguage();
    }

    if (this.isStopped || generation !== this.speechGeneration) {
      return;
    }

    for (const part of splitSpeechText(text, Speech.maxSpeechInputLength)) {
      if (this.isStopped || generation !== this.speechGeneration) {
        return;
      }

      await new Promise<void>((resolve) => {
        Speech.speak(part, {
          language: this.voiceLanguage,
          onDone: () => resolve(),
          onStopped: () => resolve(),
          onError: () => resolve(),
        });
      });
    }
  };

  // NOTE: The next piece is requested while the current one plays, so it is ready when the current one ends; a stop
  // aborts the request in flight
  private speakWithServer = async (
    text: string,
    voice: string,
    splitOn: TtsSplitOn,
    generation: number,
  ): Promise<void> => {
    const parts = getServerSpeechParts(prepareSpeakableText(text), splitOn);
    const isCurrent = (): boolean => generation === this.speechGeneration;
    const abortController = new AbortController();
    this.abortServerSpeech = () => abortController.abort();
    const fetchPart = (index: number): Promise<File> =>
      this.fetchSpeechFile(parts[index], voice, generation, index, abortController.signal);

    try {
      await setAudioModeAsync({ playsInSilentMode: true });
      let file = parts[0] && isCurrent() ? await fetchPart(0) : undefined;

      for (let index = 1; file; index++) {
        // NOTE: A failed request for the next piece stops the piece that plays: no sound after the failure
        const [nextFile] = await Promise.allSettled([
          isCurrent() && index < parts.length
            ? fetchPart(index).catch((error) => {
                if (isCurrent()) {
                  this.stopServerAudio?.();
                }
                throw error;
              })
            : undefined,
          isCurrent() ? this.playServerAudio(file.uri) : undefined,
        ]);
        file.delete();

        if (nextFile.status === 'rejected') {
          throw nextFile.reason;
        }

        file = nextFile.value;
      }
    } catch (error) {
      // NOTE: The api-client has already shown and reported a failed request that got an answer; the rest of the reply
      // is not requested
      if (!isAxiosError(error)) {
        Sentry.captureException(error);
      }

      // NOTE: With no answer the api-client shows nothing; a reply stopped or replaced meanwhile gets no toast
      if (isCurrent() && !(isAxiosError(error) && error.response)) {
        ToastService.showError(i18n.t('SHARED.SPEECH_STREAMING_SERVICE.TEXT_CANNOT_READ_ALOUD'));
      }
    } finally {
      if (isCurrent()) {
        this.speakingMessageId$.set(null);
      }
    }
  };

  // NOTE: The web app's order: model, person, admin; another order reads with a different voice than the web
  private getServerVoice(modelId: string, adminVoice: string): string {
    const modelVoice = queryClient
      .getQueryData<Array<AIModel>>(modelsApiConfig.getModelsQueryKey)
      ?.find(({ id }) => id === modelId)?.info?.meta?.tts?.voice;
    const userTts = queryClient.getQueryData<UserSettings>(usersApiConfig.getUserSettingsQueryKey)?.ui?.audio?.tts;
    // NOTE: A Kokoro voice is not the server's; a voice chosen before the admin changed the default no longer applies
    const userVoice =
      userTts?.engine !== UserTtsEngine.BROWSER_KOKORO && userTts?.defaultVoice === adminVoice
        ? userTts?.voice
        : undefined;

    // NOTE: `||`, not `??`: an empty voice must fall back to the next one, not be sent as is
    return modelVoice || userVoice || adminVoice;
  }

  // NOTE: Named by the reply and the piece, so the next piece never overwrites the one that plays
  private fetchSpeechFile = async (
    input: string,
    voice: string,
    generation: number,
    index: number,
    signal: AbortSignal,
  ): Promise<File> => {
    const audio = await audioService.createSpeech(new CreateSpeechRequest({ input, voice }), signal);
    // NOTE: Always .mp3, which the OpenAI engine returns; an engine that answers in another format may need the
    // response's content type here
    const file = new File(Paths.cache, `speech-${generation}-${index}.mp3`);
    file.write(new Uint8Array(audio));

    return file;
  };

  private playServerAudio = (uri: string): Promise<void> =>
    new Promise((resolve) => {
      const player = createAudioPlayer(uri);

      const finish = (): void => {
        this.stopServerAudio = undefined;
        player.remove();
        resolve();
      };

      this.stopServerAudio = finish;
      // NOTE: A file the player cannot play ends with an error instead of didJustFinish
      player.addListener('playbackStatusUpdate', ({ didJustFinish, error }) => {
        if (didJustFinish || error) {
          finish();
        }
      });
      player.play();
    });

  private getVoiceLanguage = async (): Promise<string> => {
    if (!this.voices?.length) {
      this.voices = await this.getAvailableVoices();
    }

    if (!this.voices.length) {
      return this.language;
    }

    const language = this.language.toLowerCase();
    const voice = this.voices.find(({ language: tag }) => {
      const normalizedTag = tag.replace('_', '-').toLowerCase();

      return normalizedTag === language || normalizedTag.startsWith(`${language}-`);
    });

    return voice?.language ?? fallbackLanguage;
  };

  private getAvailableVoices = async (): Promise<Array<Speech.Voice>> => {
    try {
      return await Speech.getAvailableVoicesAsync();
    } catch {
      return [];
    }
  };

  private addEventListener(event: string, callback: (...args: Array<any>) => void): () => void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }

    this.listeners.get(event)?.push(callback);

    return () => {
      const callbacks = this.listeners.get(event);

      if (callbacks) {
        this.listeners.set(
          event,
          callbacks.filter((func) => func !== callback),
        );
      }
    };
  }

  private emit(event: string, ...args: Array<any>): void {
    const callbacks = this.listeners.get(event);

    if (callbacks) {
      callbacks.forEach((callback) => callback(...args));
    }
  }
}

export const speechStreamingService = new SpeechStreamingService();
