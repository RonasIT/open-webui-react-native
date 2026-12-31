import { createEntityInstance, EntityPartial } from '@ronas-it/rtkq-entity-api';
import { onlineManager } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { instanceToPlain, plainToInstance } from 'class-transformer';
import { mapValues, omit } from 'lodash-es';
import { getApiService } from '@open-webui-react-native/shared/data-access/api-client';
import { EntityPromiseService } from '@open-webui-react-native/shared/data-access/base-entity';
import { Role } from '@open-webui-react-native/shared/data-access/common';
import {
  LocalChat,
  LocalChatListItem,
  localDbService,
  ServerChatListItem,
} from '@open-webui-react-native/shared/data-access/local-db';
import { queryClient } from '@open-webui-react-native/shared/data-access/query-client';
import { authApiConfig } from '../auth/config';
import { SignInResponse } from '../auth/models/sign-in-response';
import { getVersionedTerminalId } from '../terminals/utils/get-versioned-terminal-id';
import { chatServiceConfig } from './configs';
import {
  Chat,
  ChatListItem,
  ChatResponse,
  CompleteChatRequest,
  CompleteChatResponse,
  CreateNewChatRequest,
  GetArchivedChatListRequest,
  GetChatListRequest,
  Message,
  MoveChatToFolderRequest,
  ResolveToolCallRequest,
  SearchChatListRequest,
  ShareChatResponse,
} from './models';
import { BackgroundRequestOptions, getBackgroundRequestConfig } from './utils/background-request';
import { normalizeChatResponse } from './utils/normalize-chat-response';
import { prepareOutputForSave } from './utils/prepare-output-for-save';

// NOTE: Converts on a copy — the query cache must keep the parsed `output` shape. The Terminal is left out: only
// `saveChatTerminal` writes it.
const prepareChatForSave = (entity: ChatResponse): Record<string, unknown> => {
  if (!entity.chat) {
    return { ...entity };
  }

  const chat = omit(entity.chat, ['terminalId', 'machineId']);

  const withSavableOutput = (message: Message): Message => ({
    ...message,
    output: prepareOutputForSave(message.output),
  });

  return {
    ...entity,
    chat: {
      ...chat,
      history: chat.history && {
        ...chat.history,
        messages: chat.history.messages && mapValues(chat.history.messages, withSavableOutput),
      },
    },
  };
};

// NOTE: Mirrors the backend `active` flag of the chat list: an assistant message with `done: false`
// is still streaming, and storing it would save a partial reply.
const isChatStreaming = (chat: LocalChat): boolean => {
  const messages = (chat.chat as { history?: { messages?: Record<string, { role?: string; done?: boolean }> } })
    ?.history?.messages;

  return Object.values(messages ?? {}).some(({ role, done }) => role === Role.ASSISTANT && done === false);
};

// NOTE: The single place deciding which chats are stored locally: every request that returns a chat goes
// through it, the background sync included. A chat from a folder shared with the user belongs to another
// user, and a chat with a reply still streaming is stored once the reply is complete.
export const saveChatLocally = (chat: LocalChat, generation: number): Promise<void> => {
  const profile = queryClient.getQueryData<SignInResponse>(authApiConfig.getProfileQueryKey);

  if (!profile || chat.user_id !== profile.id || chat.archived || isChatStreaming(chat)) {
    return Promise.resolve();
  }

  return localDbService.upsertChat(chat, generation);
};

export interface SaveChatTerminalArgs {
  chatId: string;
  terminalId: string | null;
}

export class ChatService extends EntityPromiseService<ChatResponse> {
  constructor() {
    super({
      endpoint: chatServiceConfig.versionedRoute,
      entityConstructor: ChatResponse,
      apiService: getApiService,
    });
  }

  public async get(id: string): Promise<ChatResponse> {
    if (!onlineManager.isOnline()) {
      const stored = await this.getLocalChat(id);

      if (stored) {
        return stored;
      }
    }

    const response = await this.fetchChat(id);

    return normalizeChatResponse(createEntityInstance(ChatResponse, response));
  }

  // NOTE: Raw server JSON; the background sync calls it directly, so the local DB rules stay in this service.
  public async fetchChat(id: string, background?: BackgroundRequestOptions): Promise<LocalChat> {
    const { params, options } = getBackgroundRequestConfig(background);
    const generation = localDbService.getGeneration();
    const response = await getApiService().get<LocalChat>(chatServiceConfig.getChatRoute(id), params, options);
    const saving = saveChatLocally(response, generation);

    // NOTE: The sync waits for the write so it does not outrun the DB queue; a screen does not.
    if (background) {
      await saving;
    }

    return response;
  }

  public async getChatList(params: GetChatListRequest): Promise<Array<ChatListItem>> {
    const response = onlineManager.isOnline()
      ? await this.fetchChatList(params)
      : await localDbService.getChats({
          // NOTE: The server's defaults: no chats from folders, no pinned chats.
          folderId: params.includeFolders ? undefined : null,
          pinned: params.includePinned ? undefined : false,
          page: params.page,
          perPage: chatServiceConfig.chatsPerPage,
        });

    const data = response.map((item) =>
      plainToInstance(ChatListItem, item, {
        excludeExtraneousValues: true,
        enableImplicitConversion: true,
      }),
    );

    return data;
  }

  // NOTE: Raw server JSON; the background sync calls it directly, so the local DB rules stay in this service.
  public async fetchChatList(
    params: GetChatListRequest,
    background?: BackgroundRequestOptions,
  ): Promise<Array<ServerChatListItem>> {
    const request = instanceToPlain(new GetChatListRequest(params), { exposeUnsetFields: false });
    const { params: backgroundParams, options } = getBackgroundRequestConfig(background);
    const generation = localDbService.getGeneration();
    const response = await getApiService().get<Array<ServerChatListItem>>(
      chatServiceConfig.listRoute,
      { ...request, ...backgroundParams },
      options,
    );
    void localDbService.upsertChatListItems(response, generation);

    return response;
  }

  public async getPinnedChatList(): Promise<Array<ChatListItem>> {
    const response = onlineManager.isOnline()
      ? await this.fetchPinnedChatList()
      : await localDbService.getChats({ pinned: true });

    const data = response.map((item) =>
      plainToInstance(ChatListItem, item, {
        excludeExtraneousValues: true,
        enableImplicitConversion: true,
      }),
    );

    return data;
  }

  // NOTE: Raw server JSON; the background sync calls it directly, so the local DB rules stay in this service.
  public async fetchPinnedChatList(background?: BackgroundRequestOptions): Promise<Array<LocalChatListItem>> {
    const { params, options } = getBackgroundRequestConfig(background);
    const generation = localDbService.getGeneration();
    const response = await getApiService().get<Array<LocalChatListItem>>(
      chatServiceConfig.pinnedListRoute,
      params,
      options,
    );
    // NOTE: The default chat list excludes pinned chats, so their rows are created here.
    void localDbService.upsertChatListItems(response, generation);
    void localDbService.setPinnedChatIds(
      response.map((item) => item.id),
      generation,
    );

    return response;
  }

  public async searchChatList(params: SearchChatListRequest): Promise<Array<ChatListItem>> {
    const request = instanceToPlain<SearchChatListRequest>(params);
    const response = await getApiService().get<Array<ChatListItem>>(
      `${chatServiceConfig.versionedRoute}/search`,
      request,
    );

    const data = response.map((item) =>
      plainToInstance(ChatListItem, item, {
        excludeExtraneousValues: true,
        enableImplicitConversion: true,
      }),
    );

    return data;
  }

  public async update(params: EntityPartial<ChatResponse>): Promise<ChatResponse> {
    const updatedEntity = createEntityInstance(ChatResponse, params, {
      fromInstancePartial: true,
    });

    const generation = localDbService.getGeneration();
    const response = await getApiService().post<LocalChat>(
      `${this.endpoint}/${updatedEntity.id}`,
      prepareChatForSave(updatedEntity),
    );
    void saveChatLocally(response, generation);

    return createEntityInstance<ChatResponse>(ChatResponse, response);
  }

  // NOTE: As on the web, the working folder is cleared: it was picked on the previous Terminal.
  public async saveChatTerminal({ chatId, terminalId }: SaveChatTerminalArgs): Promise<ChatResponse> {
    const chat = instanceToPlain(new Chat({ ...getVersionedTerminalId(terminalId), workingDirectory: '' }), {
      exposeUnsetFields: false,
    });

    const generation = localDbService.getGeneration();
    const response = await getApiService().post<LocalChat>(chatServiceConfig.getChatRoute(chatId), { chat });
    void saveChatLocally(response, generation);

    return createEntityInstance<ChatResponse>(ChatResponse, response);
  }

  public async updateChatFolder(params: MoveChatToFolderRequest): Promise<ChatResponse> {
    const request = instanceToPlain<MoveChatToFolderRequest>(new MoveChatToFolderRequest(params));

    const generation = localDbService.getGeneration();
    const response = await getApiService().post<LocalChat>(`${this.endpoint}/${request.id}/folder`, request);
    void saveChatLocally(response, generation);

    return createEntityInstance<ChatResponse>(ChatResponse, response);
  }

  public async pinChat(chatId: string): Promise<ChatResponse> {
    const generation = localDbService.getGeneration();
    // NOTE: The response carries the toggled `pinned`, so the local row stays consistent with the pinned list.
    const response = await getApiService().post<LocalChat>(`${this.endpoint}/${chatId}/pin`);
    void saveChatLocally(response, generation);

    return createEntityInstance<ChatResponse>(ChatResponse, response);
  }

  public async cloneChat({ chatId, title }: { chatId: string; title: string }): Promise<ChatResponse> {
    const generation = localDbService.getGeneration();
    const response = await getApiService().post<LocalChat>(`${this.endpoint}/${chatId}/clone`, { title });
    void saveChatLocally(response, generation);

    return createEntityInstance<ChatResponse>(ChatResponse, response);
  }

  public async createNewChat(params: CreateNewChatRequest): Promise<ChatResponse> {
    const request = instanceToPlain<CreateNewChatRequest>(params);

    const generation = localDbService.getGeneration();
    const response = await getApiService().post<LocalChat>(`${chatServiceConfig.versionedRoute}/new`, request);
    void saveChatLocally(response, generation);

    return createEntityInstance(ChatResponse, response);
  }

  public async delete(id: string): Promise<void> {
    const generation = localDbService.getGeneration();
    await super.delete(id);
    void localDbService.deleteChat(id, generation);
  }

  public async completeChat(params: CompleteChatRequest): Promise<CompleteChatResponse> {
    const request = instanceToPlain<CompleteChatRequest>(params);

    const response = await getApiService().post<CompleteChatResponse>(
      `${chatServiceConfig.route}/completions`,
      request,
    );

    return plainToInstance(CompleteChatResponse, response);
  }

  public async resolveToolCall(chatId: string, messageId: string, params: ResolveToolCallRequest): Promise<void> {
    const request = instanceToPlain<ResolveToolCallRequest>(params);

    await getApiService().post<void>(
      `${chatServiceConfig.versionedRoute}/${chatId}/messages/${messageId}/resolve`,
      request,
    );
  }

  public async deleteMessage(chatId: string, messageId: string): Promise<ChatResponse> {
    const generation = localDbService.getGeneration();
    const response = await getApiService().delete<LocalChat>(
      `${chatServiceConfig.versionedRoute}/${chatId}/messages/${messageId}`,
    );
    void saveChatLocally(response, generation);

    return createEntityInstance<ChatResponse>(ChatResponse, response);
  }

  public async shareChat(chatId: string): Promise<ShareChatResponse> {
    const response = await getApiService().post<ShareChatResponse>(
      `${chatServiceConfig.versionedRoute}/${chatId}/share`,
    );

    return plainToInstance(ShareChatResponse, response);
  }

  public async deleteShareChatLink(chatId: string): Promise<void> {
    await getApiService().delete<void>(`${chatServiceConfig.versionedRoute}/${chatId}/share`);
  }

  public async archiveChat(chatId: string): Promise<ChatResponse> {
    const generation = localDbService.getGeneration();
    const response = await getApiService().post<LocalChat>(`${chatServiceConfig.versionedRoute}/${chatId}/archive`);

    // NOTE: The endpoint toggles the flag (unarchive too); archived chats are not part of the synced list.
    if (response.archived) {
      void localDbService.deleteChat(chatId, generation);
    } else {
      void saveChatLocally(response, generation);
    }

    return createEntityInstance<ChatResponse>(ChatResponse, response);
  }

  public async getArchivedChatList(params: GetArchivedChatListRequest): Promise<Array<ChatListItem>> {
    const instance = new GetArchivedChatListRequest(params);
    const request = instanceToPlain<GetArchivedChatListRequest>(instance);

    const response = await getApiService().get<Array<ChatListItem>>(
      `${chatServiceConfig.versionedRoute}/archived`,
      request,
    );

    const data = response.map((item) =>
      plainToInstance(ChatListItem, item, {
        excludeExtraneousValues: true,
        enableImplicitConversion: true,
      }),
    );

    return data;
  }

  public async unarchiveAllChats(): Promise<void> {
    const generation = localDbService.getGeneration();
    const isUnarchived = await getApiService().post<boolean>(`${chatServiceConfig.versionedRoute}/unarchive/all`);

    // NOTE: A 200 response can contain false or a proxy login page.
    if (isUnarchived !== true) {
      throw new AxiosError(undefined, AxiosError.ERR_BAD_RESPONSE);
    }

    await localDbService.unarchiveAllChats(generation);
  }

  // NOTE: Archived chats are not part of the synced list, so they leave the local DB like deleted ones.
  public async archiveAllChats(): Promise<void> {
    const generation = localDbService.getGeneration();
    await getApiService().post<void>(`${chatServiceConfig.versionedRoute}/archive/all`);
    void localDbService.deleteAllChats(generation);
  }

  public async deleteAllChats(): Promise<void> {
    const generation = localDbService.getGeneration();
    await getApiService().delete<void>(`${chatServiceConfig.versionedRoute}/`);
    void localDbService.deleteAllChats(generation);
  }

  // NOTE: The same shape as `get`, from the local database. A shared chat and a reply still streaming are not stored.
  private async getLocalChat(id: string): Promise<ChatResponse | null> {
    const stored = await localDbService.getChat(id);
    const body = stored?.chat;

    if (!body || typeof body !== 'object' || !('history' in body)) {
      return null;
    }

    const { history } = body;

    if (!history || typeof history !== 'object' || !('messages' in history) || !history.messages) {
      return null;
    }

    return normalizeChatResponse(createEntityInstance(ChatResponse, stored));
  }
}

export const chatService = new ChatService();
