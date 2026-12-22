import { ViewStyle } from 'react-native';
import { ltrLayoutStyle, rtlLayoutStyle } from '@open-webui-react-native/mobile/shared/ui/styles';

interface ContentNode {
  type: string;
  content?: string;
  children?: Array<ContentNode>;
}

// Hebrew and Arabic letters, without the Arabic digits.
const rtlLetterPattern = /[\u05D0-\u05EA\u0620-\u064A\u066E-\u06D3\u0750-\u077F\u08A0-\u08C9\uFB1D-\uFDFB\uFE70-\uFEFC]/g;
// Latin, Greek, Cyrillic, Indic, Thai, Japanese, Chinese and Korean letters.
const ltrLetterPattern =
  /[A-Za-z\u00C0-\u024F\u0370-\u052F\u0904-\u0939\u0985-\u09B9\u0A05-\u0A39\u0A85-\u0AB9\u0B05-\u0B39\u0B85-\u0BB9\u0C05-\u0C39\u0C85-\u0CB9\u0D05-\u0D39\u0E01-\u0E30\u3040-\u30FF\u3400-\u9FFF\uAC00-\uD7AF]/g;

const getProseText = (node: ContentNode): string => {
  if (node.type.includes('math')) return '';

  if (node.type === 'text') return node.content ?? '';

  return (node.children ?? []).map(getProseText).join('');
};

// NOTE: a row is split around its formulas, so a layout against the sentence direction reverses its word order.
// The majority of letters decides: an Arabic sentence often starts with a Latin product name.
export const getContentDirectionStyle = (node: ContentNode): ViewStyle => {
  const text = getProseText(node);
  const rtlCount = text.match(rtlLetterPattern)?.length ?? 0;
  const ltrCount = text.match(ltrLetterPattern)?.length ?? 0;

  return rtlCount > ltrCount ? rtlLayoutStyle : ltrLayoutStyle;
};
