import { redirectChatLink, takePendingChatId } from './chat-link';

describe('saved chat links', () => {
  afterEach(() => {
    takePendingChatId();
  });

  it.each([true, false])('waits for startup and consumes the destination only once (signed in: %s)', (signedIn) => {
    expect(redirectChatLink('custom://chat/a-123', 'custom', true, signedIn)).toBe('/');
    expect(takePendingChatId()).toBe('a-123');
    expect(takePendingChatId()).toBeUndefined();
  });

  it('leaves sign-in on screen and keeps only the most recent link', () => {
    expect(redirectChatLink('app://c/first', 'app', false, false)).toBeNull();
    expect(redirectChatLink('app://c/second', 'app', false, false)).toBeNull();
    expect(takePendingChatId()).toBe('second');
  });

  it('opens the chat directly on a warm launch without forwarding query or fragment parameters', () => {
    expect(redirectChatLink('app:///c/a-123?isNewChat=true#other', 'app', false, true)).toBe('/chat/a-123');
    expect(takePendingChatId()).toBeUndefined();
  });

  it.each(['', '../foo', 'a/b', 'foo%2Fbar', 'temporary:session', 'list', 'create', 'x'.repeat(129)])(
    'drops invalid or reserved IDs (%s)',
    (id) => {
      expect(redirectChatLink(`app://c/${id}`, 'app', true, true)).toBe('/');
      expect(redirectChatLink(`app://c/${id}`, 'app', false, true)).toBeNull();
      expect(takePendingChatId()).toBeUndefined();
    },
  );

  it.each([null, 'app://settings', 'app://chat/list', 'https://example.com/c/123', 'exp://localhost'])(
    'preserves other links',
    (path) => {
      expect(redirectChatLink(path, 'app', false, true)).toBe(path);
    },
  );
});
