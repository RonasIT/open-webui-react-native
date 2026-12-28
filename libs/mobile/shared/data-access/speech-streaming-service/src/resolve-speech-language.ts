import { LanguageCode } from '@open-webui-react-native/shared/utils/config';

const latinPattern = /\p{Script=Latin}/gu;
const cyrillicPattern = /\p{Script=Cyrillic}/gu;
// NOTE: Russian has none of these letters, which is what tells the two apart
const ukrainianPattern = /[іїєґ]/giu;
const cjkPattern = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/gu;
const arabicPattern = /\p{Script=Arabic}/gu;
const devanagariPattern = /\p{Script=Devanagari}/gu;
const hangulPattern = /\p{Script=Hangul}/gu;
const kanaPattern = /[\p{Script=Hiragana}\p{Script=Katakana}]/u;
const minLetterCount = 20;
const minUnmarkedCyrillicCount = 60;

// NOTE: Languages not listed here are written in Latin script
const languagePatterns: Partial<Record<string, RegExp>> = {
  [LanguageCode.RUSSIAN]: cyrillicPattern,
  [LanguageCode.UKRAINIAN]: ukrainianPattern,
  [LanguageCode.CHINESE]: cjkPattern,
  [LanguageCode.JAPANESE]: cjkPattern,
  [LanguageCode.ARABIC]: arabicPattern,
  [LanguageCode.HINDI]: devanagariPattern,
  [LanguageCode.KOREAN]: hangulPattern,
};

const countLetters = (text: string, pattern: RegExp): number => text.match(pattern)?.length ?? 0;

// NOTE: Fewer letters (e.g. "Docker,") can't tell the language of the reply. \p{M} counts Hindi vowel signs, which are
// marks, not letters: without it a short Hindi reply stays below the minimum
const hasEnoughLettersForSpeechLanguage = (text: string): boolean =>
  countLetters(text, /[\p{L}\p{M}]/gu) >= minLetterCount;

// NOTE: A Ukrainian reply may start without і, ї, є or ґ, so a streamed Cyrillic one waits for more text before it is
// taken for Russian
export const canResolveStreamedSpeechLanguage = (text: string, language: string): boolean => {
  if (!hasEnoughLettersForSpeechLanguage(text)) {
    return false;
  }

  if (language !== LanguageCode.UKRAINIAN || countLetters(text, ukrainianPattern) > 0) {
    return true;
  }

  const cyrillicCount = countLetters(text, cyrillicPattern);

  return cyrillicCount === 0 || cyrillicCount >= minUnmarkedCyrillicCount;
};

const getDominantScriptLanguage = (text: string): LanguageCode | undefined => {
  const latinCount = countLetters(text, latinPattern);
  const cyrillicCount = countLetters(text, cyrillicPattern);
  const cjkCount = countLetters(text, cjkPattern);
  const arabicCount = countLetters(text, arabicPattern);
  const devanagariCount = countLetters(text, devanagariPattern);
  const hangulCount = countLetters(text, hangulPattern);

  if (hangulCount > Math.max(latinCount, cyrillicCount, cjkCount, arabicCount, devanagariCount)) {
    return LanguageCode.KOREAN;
  }

  if (!latinCount && !cyrillicCount && !cjkCount && !arabicCount && !devanagariCount) {
    return undefined;
  }

  if (devanagariCount > Math.max(latinCount, cyrillicCount, cjkCount, arabicCount)) {
    return LanguageCode.HINDI;
  }

  if (latinCount >= cyrillicCount && latinCount >= cjkCount && latinCount >= arabicCount) {
    return LanguageCode.ENGLISH;
  }

  if (cyrillicCount >= cjkCount && cyrillicCount >= arabicCount) {
    return LanguageCode.RUSSIAN;
  }

  if (arabicCount >= cjkCount) {
    return LanguageCode.ARABIC;
  }

  return kanaPattern.test(text) ? LanguageCode.JAPANESE : LanguageCode.CHINESE;
};

// NOTE: Switches only when the text has no letter of the app language's script; of the languages that share a script only Ukrainian is told from Russian
export const resolveSpeechLanguage = (text: string, language: string): string => {
  const languagePattern = languagePatterns[language.split('-')[0].toLowerCase()] ?? latinPattern;

  if (!hasEnoughLettersForSpeechLanguage(text) || countLetters(text, languagePattern) > 0) {
    return language;
  }

  return getDominantScriptLanguage(text) ?? language;
};
