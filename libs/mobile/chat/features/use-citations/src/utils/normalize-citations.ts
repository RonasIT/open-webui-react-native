import { MessageSource, Source } from '@open-webui-react-native/shared/data-access/common';
import { Citation } from '../types';

const decodeCitationUrl = (url: string): string => {
  try {
    return decodeURIComponent(url);
  } catch {
    return url;
  }
};

export const normalizeCitations = (sources: Array<MessageSource> = []): Array<Citation> => {
  const citationsBySource = new Map<string, Citation>();

  for (const source of sources) {
    if (!source || Object.keys(source).length === 0) continue;

    source.document.forEach((document, index) => {
      const metadata = source.metadata?.[index];
      const distance = source.distances?.[index];
      const rawSource = metadata?.source ?? source.source?.id ?? 'N/A';

      const existing = citationsBySource.get(rawSource);

      if (existing) {
        existing.document.push(document);
        if (metadata) existing.metadata.push(metadata);

        if (distance !== undefined) {
          if (!existing.distances) existing.distances = [];
          existing.distances.push(distance);
        }

        return;
      }

      let sourceData: Partial<Source> & { url?: string } = { ...source.source };

      if (metadata?.name) {
        sourceData = { ...sourceData, name: metadata.name };
      }

      if (rawSource.startsWith('http://') || rawSource.startsWith('https://')) {
        sourceData = { ...sourceData, name: decodeCitationUrl(rawSource), url: rawSource };
      }

      // NOTE: The id is the citation's position, not a name stripped of characters: a Markdown link
      // destination rewrites `%` and spaces, and stripping characters merges different sources.
      citationsBySource.set(rawSource, {
        id: String(citationsBySource.size),
        source: sourceData,
        document: [document],
        metadata: metadata ? [metadata] : [],
        distances: distance !== undefined ? [distance] : undefined,
      });
    });
  }

  return Array.from(citationsBySource.values());
};
