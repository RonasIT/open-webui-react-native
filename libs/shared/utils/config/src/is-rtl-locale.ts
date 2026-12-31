import { LanguageCode } from './enums';

export const isRtlLocale = (locale: string): boolean => locale === LanguageCode.ARABIC;
