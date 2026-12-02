import type { WebViewSourceUri } from 'react-native-webview/lib/WebViewTypes';

export const buildWebViewSource = (
  uri: string,
  serverHeaders: Record<string, string> | undefined,
): WebViewSourceUri => ({
  uri,
  headers: uri !== 'about:blank' ? serverHeaders : undefined,
});
