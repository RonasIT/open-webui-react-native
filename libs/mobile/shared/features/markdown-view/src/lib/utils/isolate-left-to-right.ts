import { ReactNode } from 'react';

// NOTE: Android ignores writingDirection, so inside Arabic text "--help" reads as "help--". The Unicode isolate keeps the
// fragment left to right. The invisible characters cannot be copied: markdown text is not selectable.
export const isolateLeftToRight = (text: string): string => `\u2066${text}\u2069`;

// NOTE: The words of a link title set their own direction, so an Arabic title stays right to left.
export const isolateByFirstLetter = (text: ReactNode): Array<ReactNode> => ['\u2068', text, '\u2069'];
