// Keep only the destination, never a server address or credentials from a link.
let pendingChatId: string | undefined;

export function takePendingChatId(): string | undefined {
  const id = pendingChatId;
  pendingChatId = undefined;

  return id;
}

export function redirectChatLink(
  path: string | null,
  scheme: string,
  initial: boolean,
  isAuthenticated: boolean,
): string | null {
  if (!path) return path;

  const prefix = `${scheme}://`;
  if (!path.toLowerCase().startsWith(prefix.toLowerCase())) return path;

  const route = path.slice(prefix.length).replace(/^\//, '').split(/[?#]/, 1)[0];
  if (!/^(chat|c)(\/|$)/.test(route)) return path;

  const id = /^(?:chat|c)\/([a-zA-Z0-9_-]{1,128})\/?$/.exec(route)?.[1];

  if (!id || ['create', 'list', 'search', 'archived-chats', 'search-archived-chats'].includes(id)) {
    if (id && route.startsWith('chat/')) return path;

    return initial ? '/' : null;
  }

  if (!initial && isAuthenticated) return `/chat/${id}`;

  // The main stack is protected until the saved session is restored or sign-in finishes.
  // A warm link during sign-in must leave the current step (including MFA) on screen.
  pendingChatId = id;

  return initial ? '/' : null;
}
