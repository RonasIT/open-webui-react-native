import { terminalFilesSheetConfig } from '../config';

const { maxTextBlockLength } = terminalFilesSheetConfig;

// NOTE: A block ends at the last line break that fits, or in the middle of a line longer than a block.
const textBlockRegExp = new RegExp(`[^]{1,${maxTextBlockLength}}(?:\\n|$)|[^]{${maxTextBlockLength}}`, 'gu');

export const getTextBlocks = (text: string): Array<string> =>
  (text.match(textBlockRegExp) ?? []).map((block) => block.replace(/\n$/, ''));
