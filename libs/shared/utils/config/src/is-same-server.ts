import { resolveApiUrl } from './get-api-url';

const readOrigin = (url: string): string | undefined => {
  try {
    const { origin } = new URL(url);

    return origin === 'null' ? undefined : origin;
  } catch {
    return undefined;
  }
};

const readServerOrigin = (url?: string | null): string | undefined => {
  if (!url) {
    return undefined;
  }

  const origin = readOrigin(url);

  return origin === undefined ? undefined : readOrigin(resolveApiUrl(url));
};

const matchesServerOrigin = (origin: string | undefined, serverUrl?: string | null): boolean =>
  Boolean(origin) && origin === readServerOrigin(serverUrl);

// NOTE: Scheme, host and port identify the server: `http://` is another server, the test alias is the server it
// resolves to, and a relative or local URI is never a server.
export const isSameServer = (firstUrl: string | null, secondUrl: string): boolean =>
  matchesServerOrigin(readServerOrigin(firstUrl), secondUrl);

// NOTE: A request carries credentials only to the origin it names: the test alias resolves to this server, but a
// request to the alias host itself must not receive them.
export const isRequestToServer = (requestUrl: string, serverUrl?: string | null): boolean =>
  matchesServerOrigin(readOrigin(requestUrl), serverUrl);
