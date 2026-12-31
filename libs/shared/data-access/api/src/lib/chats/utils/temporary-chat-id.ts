import uuid from 'react-native-uuid';

import { isServerVersionAtLeast } from '../../app-configuration/utils/is-server-version-at-least';

// NOTE: The prefix Open WebUI treats as temporary (utils/chat_id.py). A synthetic id for socket/streaming
// correlation, never a chats-table row.
const temporaryChatIdPrefix = 'temporary:';

export const createTemporaryChatId = (sessionId?: string): string => {
  // NOTE: Open WebUI 0.12.0–0.12.5 needs the bare socket id to stop generation; remove with 0.12.5 support.
  const conversation = sessionId && isServerVersionAtLeast('0.13.0') ? `:${uuid.v4()}` : '';

  return `${temporaryChatIdPrefix}${sessionId || uuid.v4()}${conversation}`;
};

export const isTemporaryChatId = (id?: string | null): boolean => Boolean(id?.startsWith(temporaryChatIdPrefix));
