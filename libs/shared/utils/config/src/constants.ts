import { LanguageCode, MarkdownRenderer } from './enums';

export const constants = {
  defaultLocale: LanguageCode.ENGLISH,
  defaultMarkdownRenderer: MarkdownRenderer.DEFAULT,
  privacyPolicyUrl: 'https://github.com/RonasIT/open-webui-react-native/blob/main/PRIVACY_POLICY.md',
  supportEmail: 'openmobileui@ronasit.com',
};

export const availableLanguages = [
  { code: LanguageCode.ENGLISH, label: 'English' },
  { code: LanguageCode.RUSSIAN, label: 'Русский' },
  { code: LanguageCode.SPANISH, label: 'Español' },
  { code: LanguageCode.PORTUGUESE, label: 'Português' },
  { code: LanguageCode.FRENCH, label: 'Français' },
  { code: LanguageCode.GERMAN, label: 'Deutsch' },
  { code: LanguageCode.CHINESE, label: '中文' },
  { code: LanguageCode.JAPANESE, label: '日本語' },
  { code: LanguageCode.ROMANIAN, label: 'Română' },
  { code: LanguageCode.ITALIAN, label: 'Italiano' },
  { code: LanguageCode.ARABIC, label: 'العربية' },
  { code: LanguageCode.HINDI, label: 'हिन्दी' },
  { code: LanguageCode.TURKISH, label: 'Türkçe' },
  { code: LanguageCode.POLISH, label: 'Polski' },
  { code: LanguageCode.UKRAINIAN, label: 'Українська' },
  { code: LanguageCode.DUTCH, label: 'Nederlands' },
  { code: LanguageCode.KOREAN, label: '한국어' },
  { code: LanguageCode.INDONESIAN, label: 'Bahasa Indonesia' },
] as const;

export const availableMarkdownRenderers = [
  { code: MarkdownRenderer.DEFAULT, labelKey: 'TEXT_MARKDOWN_RENDERER_DEFAULT' },
  { code: MarkdownRenderer.NITRO, labelKey: 'TEXT_MARKDOWN_RENDERER_NITRO' },
] as const;
