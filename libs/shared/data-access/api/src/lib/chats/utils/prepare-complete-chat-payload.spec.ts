import 'reflect-metadata';
import { instanceToPlain, plainToInstance } from 'class-transformer';
import { queryClient } from '@open-webui-react-native/shared/data-access/query-client';
import { appConfigurationApiConfig } from '../../app-configuration/config';
import { Configuration } from '../../app-configuration/models';
import { terminalsApiConfig } from '../../terminals/config';
import { Terminal } from '../../terminals/models';
import { usersApiConfig } from '../../users/config';
import { UserSettings } from '../../users/models';
import { chatQueriesKeys } from '../chat-queries-keys';
import { ToolApprovalMode } from '../enums';
import { ChatResponse } from '../models';
import { chatTerminalState$, resetChatSessionState, toolApprovalState$ } from '../state';
import { prepareCompleteChatPayload } from './prepare-complete-chat-payload';
import { setChatParamsQueryData } from './set-chat-params-query-data';

const chatId = 'chat-id';

const setServer = (features: Record<string, boolean>, version = '0.14.3'): void => {
  queryClient.setQueryData(
    appConfigurationApiConfig.getConfigQueryKey,
    plainToInstance(Configuration, { version, features }),
  );
};

const setMachines = (ids: Array<string>, version = '0.14.3'): void => {
  queryClient.setQueryData(
    terminalsApiConfig.getTerminalsQueryKey(version),
    ids.map((id) => new Terminal({ id, name: id })),
  );
};

const setChat = (params: Record<string, unknown>): void => {
  queryClient.setQueryData(
    chatQueriesKeys.get(chatId).queryKey,
    plainToInstance(ChatResponse, { id: chatId, chat: { params, history: { messages: {} } } }),
  );
};

const setUserDefault = (mode: string): void => {
  queryClient.setQueryData(
    usersApiConfig.getUserSettingsQueryKey,
    plainToInstance(UserSettings, { ui: { params: { tool_approval_mode: mode } } }),
  );
};

// NOTE: The body as it leaves the app, with the server's field names.
const getRequestBody = (): Record<string, unknown> =>
  instanceToPlain(
    prepareCompleteChatPayload({
      chatId,
      messageId: 'message-id',
      messages: [],
      sessionId: 'session-id',
      model: 'model',
    }),
  );

describe('prepareCompleteChatPayload', () => {
  beforeEach(() => {
    queryClient.clear();
    resetChatSessionState();
  });

  afterAll(() => queryClient.clear());

  describe('tool approval mode', () => {
    const permissions = { enable_tool_permissions: true };
    const permissionsWithAuto = { enable_tool_permissions: true, enable_tool_permissions_auto: true };

    it('leaves the mode to the server until one is picked', () => {
      setServer(permissionsWithAuto);

      expect(getRequestBody().params).toBeUndefined();
    });

    it.each(Object.values(ToolApprovalMode))('sends a picked %s when the server offers Auto', (mode) => {
      setServer(permissionsWithAuto);
      toolApprovalState$.mode.set(mode);

      expect(getRequestBody().params).toMatchObject({ tool_approval_mode: mode });
    });

    it('sends ask for a picked Auto the server does not offer', () => {
      setServer(permissions);
      toolApprovalState$.mode.set(ToolApprovalMode.AUTO);

      expect(getRequestBody().params).toMatchObject({ tool_approval_mode: 'ask' });
    });

    it('sends nothing to a server without tool permissions', () => {
      setServer({ enable_tool_permissions: false });
      toolApprovalState$.mode.set(ToolApprovalMode.ASK);

      expect(getRequestBody().params).toBeUndefined();
    });

    it('keeps the mode saved with the chat over the one last picked in the app', () => {
      setServer(permissionsWithAuto);
      setChat({ tool_approval_mode: 'ask' });
      toolApprovalState$.mode.set(ToolApprovalMode.FULL);

      expect(getRequestBody().params).toMatchObject({ tool_approval_mode: 'ask' });
    });

    it('changes only the mode when one is picked in a chat', () => {
      setServer(permissionsWithAuto);
      setChat({ system: 'prompt', tool_approval_mode: 'ask' });
      const getParams = (): unknown =>
        queryClient.getQueryData<ChatResponse>(chatQueriesKeys.get(chatId).queryKey)?.chat.params;
      setChatParamsQueryData(chatId, { ...(getParams() as object), tool_approval_mode: ToolApprovalMode.AUTO });

      expect(getRequestBody().params).toMatchObject({ tool_approval_mode: 'auto' });
      expect(getParams()).toEqual({ system: 'prompt', tool_approval_mode: 'auto' });
    });

    it('uses the default saved on the web in a chat without a mode', () => {
      setServer(permissionsWithAuto);
      setChat({});
      setUserDefault('ask');
      expect(getRequestBody().params).toMatchObject({ tool_approval_mode: 'ask' });

      toolApprovalState$.mode.set(ToolApprovalMode.FULL);
      expect(getRequestBody().params).toMatchObject({ tool_approval_mode: 'full' });
    });

    it('forgets the picked mode with the session', () => {
      setServer(permissionsWithAuto);
      toolApprovalState$.mode.set(ToolApprovalMode.FULL);
      resetChatSessionState();

      expect(getRequestBody().params).toBeUndefined();
    });
  });

  describe('machine', () => {
    it('sends the machine the chat is switched to', () => {
      setServer({});
      setMachines(['first', 'second']);

      chatTerminalState$[chatId].set('first');
      expect(getRequestBody().machine_id).toBe('first');

      chatTerminalState$[chatId].set('second');
      expect(getRequestBody().machine_id).toBe('second');

      chatTerminalState$[chatId].delete();
      expect(getRequestBody().machine_id).toBeUndefined();
    });

    it('does not send a machine that is no longer listed', () => {
      setServer({});
      setMachines(['first']);
      chatTerminalState$[chatId].set('second');

      expect(getRequestBody().machine_id).toBeUndefined();
    });

    it('uses the old field name before Open WebUI 0.13.5', () => {
      setServer({}, '0.13.4');
      setMachines(['first'], '0.13.4');
      chatTerminalState$[chatId].set('first');

      expect(getRequestBody()).toMatchObject({ terminal_id: 'first' });
      expect(getRequestBody().machine_id).toBeUndefined();
    });
  });
});
