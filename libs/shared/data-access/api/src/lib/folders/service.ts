import { onlineManager } from '@tanstack/react-query';
import { HttpStatusCode } from 'axios';
import { instanceToPlain, plainToInstance } from 'class-transformer';
import { getApiService } from '@open-webui-react-native/shared/data-access/api-client';
import { EntityPromiseService } from '@open-webui-react-native/shared/data-access/base-entity';
import { LocalChat, localDbService, LocalFolder } from '@open-webui-react-native/shared/data-access/local-db';
import { ChatResponse } from '../chats/models/chat-response';
import { saveChatLocally } from '../chats/service';
import { BackgroundRequestOptions, getBackgroundRequestConfig } from '../chats/utils/background-request';
import { foldersApiConfig } from './config';
import {
  CreateFolderRequest,
  FolderListItem,
  FolderResponse,
  GetFolderChatListRequest,
  SharedFolderChatListItem,
  SharedFolderChatsResponse,
  SharedFolderListItem,
  UpdateFolderAccessRequest,
  UpdateFolderRequest,
} from './models';

class FoldersService extends EntityPromiseService<FolderResponse> {
  constructor() {
    super({
      endpoint: foldersApiConfig.route,
      entityConstructor: FolderResponse,
      apiService: getApiService,
    });
  }

  public async createFolder(params: CreateFolderRequest): Promise<FolderListItem> {
    const request = instanceToPlain<CreateFolderRequest>(new CreateFolderRequest(params));

    const response = await getApiService().post<FolderListItem>(`${foldersApiConfig.route}/`, request);

    return plainToInstance(FolderListItem, response);
  }

  public async updateFolder(params: UpdateFolderRequest): Promise<FolderResponse> {
    // Backend forbids extra fields in the body (`id` is passed via URL only)
    const { id, ...request } = instanceToPlain<UpdateFolderRequest>(new UpdateFolderRequest(params));

    const response = await getApiService().post<FolderResponse>(
      `${foldersApiConfig.route}/${params.id}/update`,
      request,
    );

    return plainToInstance(FolderResponse, response);
  }

  public async updateFolderAccess(params: UpdateFolderAccessRequest): Promise<FolderResponse> {
    // Backend forbids extra fields in the body (`id` is passed via URL only)
    const { id, ...request } = instanceToPlain<UpdateFolderAccessRequest>(new UpdateFolderAccessRequest(params));

    const response = await getApiService().post<FolderResponse>(
      `${foldersApiConfig.route}/${params.id}/access/update`,
      request,
    );

    return plainToInstance(FolderResponse, response);
  }

  public async getFolders(): Promise<Array<FolderListItem>> {
    const response = onlineManager.isOnline() ? await this.fetchFolders() : await localDbService.getFolders();

    return response.map((item) => plainToInstance(FolderListItem, item));
  }

  // NOTE: Raw server JSON; the background sync calls it directly, so the local DB rules stay in this service.
  public async fetchFolders(background?: BackgroundRequestOptions): Promise<Array<LocalFolder>> {
    const { params, options } = getBackgroundRequestConfig(background);
    const generation = localDbService.getGeneration();
    const response = await getApiService().get<Array<LocalFolder>>(foldersApiConfig.listRoute, params, options);
    void localDbService.replaceFolders(response, generation);

    return response;
  }

  // NOTE: The backend deletes the subfolders and every chat in them too (`delete_contents` defaults to true).
  public async delete(id: string): Promise<void> {
    const generation = localDbService.getGeneration();
    await super.delete(id);
    void localDbService.deleteFolder(id, generation);
  }

  // NOTE: Folders shared with the current user do not come from `GET /folders/`, which only lists
  // the ones they own.
  public async getSharedFolders(): Promise<Array<SharedFolderListItem>> {
    const { status, data } = await getApiService().get<Array<SharedFolderListItem>>(
      `${foldersApiConfig.route}/shared`,
      undefined,
      {
        fullResponse: true,
        // NOTE: The route exists since Open WebUI 0.10; older servers answer 404, which means "none".
        validateStatus: (code) => (code >= 200 && code < 300) || code === HttpStatusCode.NotFound,
      },
    );

    if (status === HttpStatusCode.NotFound) {
      return [];
    }

    return data.map((item) => plainToInstance(SharedFolderListItem, item));
  }

  public async getFolderChatList({
    folderId,
    page,
  }: GetFolderChatListRequest): Promise<Array<SharedFolderChatListItem>> {
    // NOTE: Only the user's own chats are stored, so a folder shared with them is empty offline.
    // The server leaves pinned chats out of a folder, and the offline pages must match the online ones.
    if (!onlineManager.isOnline()) {
      const chats = await localDbService.getChats({
        folderId,
        pinned: false,
        page,
        perPage: foldersApiConfig.chatsPerPage,
      });

      return chats.map((item) =>
        plainToInstance(SharedFolderChatListItem, item, {
          excludeExtraneousValues: true,
          enableImplicitConversion: true,
        }),
      );
    }

    const response = await getApiService().get<SharedFolderChatsResponse>(
      `${foldersApiConfig.route}/${folderId}/shared/chats`,
      // NOTE: Open WebUI 0.11 puts unread chats first, which the app does not show; the local database pages
      // offline by `updated_at`, the default before 0.11, and the pages loaded online and offline must match.
      instanceToPlain(new GetFolderChatListRequest({ page, sortBy: 'updated_at' }), { exposeUnsetFields: false }),
    );

    const { chats, hasMore } = plainToInstance(SharedFolderChatsResponse, response, {
      excludeExtraneousValues: true,
      enableImplicitConversion: true,
    });

    // NOTE: Open WebUI 0.10.0–0.10.2 ignores `page`, returns the first 60 chats and has no `has_more`;
    // remove with 0.10.2 support.
    if (hasMore === undefined && page > 1) {
      return [];
    }

    return chats ?? [];
  }

  public async getFolderChats(id: string): Promise<Array<ChatResponse>> {
    const generation = localDbService.getGeneration();
    const response = await getApiService().get<Array<LocalChat>>(`${foldersApiConfig.chatsRoute}/folder/${id}`);
    response.forEach((chat) => void saveChatLocally(chat, generation));

    return response.map((item) => plainToInstance(ChatResponse, item));
  }
}

export const foldersService = new FoldersService();
