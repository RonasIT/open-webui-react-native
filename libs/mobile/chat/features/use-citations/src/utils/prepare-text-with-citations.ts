import { CitationPrefix } from '../enums';
import { Citation } from '../types';

export const prepareTextWithCitations = (text: string, citations: Array<Citation>): string => {
  // NOTE: [N] and [N#P] (a paragraph, 0.14.0+); a run of one source's markers, like [1#4][1#5], is one link
  return text.replace(/\[(\d+)(?:#\d+)?\](?:\[\1(?:#\d+)?\])*/g, (match, indexStr) => {
    const index = parseInt(indexStr, 10) - 1;
    const citation = citations[index];

    if (!citation) return match;

    const filename = citation.source.name ?? `${CitationPrefix.CITATION} ${index + 1}`;
    const label = filename.replace(/[\\[\]*_~`$&<>|]/g, '\\$&');

    return `[${label}](${CitationPrefix.CITATION}${citation.id})`;
  });
};
