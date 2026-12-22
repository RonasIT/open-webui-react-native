interface ContentNode {
  type: string;
  content?: string;
  children?: Array<ContentNode>;
}

const strongCharPattern = /[A-Za-z\u00C0-\u024F\u0370-\u052F\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;
const rtlCharPattern = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;

const getProseText = (node: ContentNode): string => {
  if (node.type.includes('math')) return '';

  if (node.type === 'text') return node.content ?? '';

  return (node.children ?? []).map(getProseText).join('');
};

export const isLtrContent = (node: ContentNode): boolean => {
  const firstStrongChar = getProseText(node).match(strongCharPattern)?.[0];

  return !firstStrongChar || !rtlCharPattern.test(firstStrongChar);
};
