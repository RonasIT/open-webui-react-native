import { i18n } from '@ronas-it/react-native-common-modules/i18n';
import { AttachedListItem, ImageData } from '@open-webui-react-native/shared/data-access/common';
import { getCachedSelectableTerminals } from '../../terminals/utils/get-cached-selectable-terminals';
import { getVersionedTerminalId } from '../../terminals/utils/get-versioned-terminal-id';
import { Chat, CreateNewChatRequest } from '../models';
import { buildMessagesHistory } from './build-messages-history';
import { createMessagePair } from './create-message-pair';
import { getCompletionFiles } from './get-completion-files';
import { isTerminalSavedWithChat } from './is-terminal-saved-with-chat';

export interface PrepareCreateChatPayloadArgs {
  prompt: string;
  model: string;
  attachedItems?: Array<AttachedListItem>;
  attachedImages?: Array<ImageData>;
  folderId?: string;
  systemPrompt?: string;
  terminalId?: string;
}

export function prepareCreateChatPayload({
  prompt,
  model,
  attachedItems,
  attachedImages,
  folderId,
  systemPrompt,
  terminalId,
}: PrepareCreateChatPayloadArgs): CreateNewChatRequest {
  const { userMessage, assistantMessage, assistantMessageId, timestampMs } = createMessagePair({
    prompt,
    model,
    attachedItems,
    attachedImages,
  });

  const history = buildMessagesHistory({}, userMessage, assistantMessage, assistantMessageId);
  const savedTerminalId = isTerminalSavedWithChat()
    ? getCachedSelectableTerminals().find(({ id }) => id === terminalId)?.id
    : undefined;

  return new CreateNewChatRequest({
    chat: new Chat({
      history,
      timestamp: timestampMs,
      title: i18n.t('SHARED.COMMON.TEXT_NEW_CHAT'),
      id: '',
      params: systemPrompt ? { system: systemPrompt } : {},
      tags: [],
      models: [model],
      files: getCompletionFiles([userMessage, assistantMessage]),
      ...getVersionedTerminalId(savedTerminalId),
    }),
    folderId,
  });
}
