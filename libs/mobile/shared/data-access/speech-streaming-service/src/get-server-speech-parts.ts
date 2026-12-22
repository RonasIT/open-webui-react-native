import { TtsSplitOn } from '@open-webui-react-native/shared/data-access/api';

const minPartWordCount = 4;
const minPartLength = 50;

const splitTrimmed = (text: string, separator: RegExp): Array<string> =>
  text
    .split(separator)
    .map((part) => part.trim())
    .filter(Boolean);

const isShortPart = (part: string): boolean => part.split(/\s+/).length < minPartWordCount || part.length < minPartLength;

// NOTE: As the web app's extractSentencesForAudio: a short sentence is joined with the next one, so the server
// gets fewer requests
const joinShortSentences = (sentences: Array<string>): Array<string> =>
  sentences.reduce<Array<string>>((parts, sentence) => {
    const lastPart = parts.at(-1);

    if (lastPart !== undefined && isShortPart(lastPart)) {
      parts[parts.length - 1] = `${lastPart} ${sentence}`;
    } else {
      parts.push(sentence);
    }

    return parts;
  }, []);

// NOTE: Mirrors the web app's getMessageContentParts for audio.tts.split_on; unknown values cut by punctuation
export const getServerSpeechParts = (text: string, splitOn: TtsSplitOn): Array<string> => {
  switch (splitOn) {
    case TtsSplitOn.NONE:
      return [text.trim()].filter(Boolean);
    case TtsSplitOn.PARAGRAPHS:
      return splitTrimmed(text, /\n+/);
    default:
      return joinShortSentences(splitTrimmed(text, /(?<=[.!?])\s+|\n+/));
  }
};
