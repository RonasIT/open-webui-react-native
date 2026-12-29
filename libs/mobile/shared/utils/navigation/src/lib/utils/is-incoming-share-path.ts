export function isIncomingSharePath(path: string): boolean {
  try {
    const url = new URL(path);

    return url.hostname === 'expo-sharing' || url.pathname === '/expo-sharing';
  } catch {
    return path === '/expo-sharing' || path.startsWith('/expo-sharing?');
  }
}
