// NOTE: The share extension opens `{scheme}://expo-sharing` (iOS may also deliver
// `{scheme}:///expo-sharing`). That host is not a screen: without this rewrite Expo Router
// shows Unmatched Route. Cold start has to land on `/` so `index` can send a signed-out
// person to sign-in. A running app stays where it is (`null`); `useIncomingSharedImages`
// then opens the new chat, or the open new-chat composer attaches the photos.
function isIncomingSharePath(path: string): boolean {
  try {
    const url = new URL(path);

    return url.hostname === 'expo-sharing' || url.pathname === '/expo-sharing';
  } catch {
    return path === '/expo-sharing' || path.startsWith('/expo-sharing?');
  }
}

export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }): string | null {
  try {
    if (!isIncomingSharePath(path)) {
      return path;
    }

    return initial ? '/' : null;
  } catch {
    return '/';
  }
}
