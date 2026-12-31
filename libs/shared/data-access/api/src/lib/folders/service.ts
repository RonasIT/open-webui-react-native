import { createEntityInstance } from '@ronas-it/rtkq-entity-api';
import { onlineManager } from '@tanstack/react-query';
import { instanceToPlain, plainToInstance } from 'class-transformer';
import { getApiService } from '@open-webui-react-native/shared/data-access/api-client';
import { EntityPromiseService } from '@open-webui-react-native/shared/data-access/base-entity';
import { LocalChat, localDbService, LocalFolder } from '@open-webui-react-native/shared/data-access/local-db';
import { isServerVersionAtLeast } from '../app-configuration/utils/is-server-version-at-least';
import { ChatResponse } from '../chats/models/chat-response';
import { saveChatLocally } from '../chats/service';
import { BackgroundRequestOptions, getBackgroundRequestConfig } from '../chats/utils/background-request';
import { foldersApiConfig } from './config';
import { AccessPermission } from './enums/access-permission';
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
import { FolderNameIdResponse } from './types';
import { getOrFetchProfile } from './utils';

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

  // NOTE: No toast, no report: without the folder (disabled, no access) its chat only loses the folder's Terminal.
  public async getChatFolder(id: string): Promise<FolderResponse> {
    const response = await getApiService().get<FolderResponse>(`${foldersApiConfig.route}/${id}`, {
      skipToast: true,
      skipSentryReport: true,
    });

    return createEntityInstance(FolderResponse, response);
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
    // NOTE: Open WebUI 0.14.1+ lists the folders shared with the user here too; remove with 0.14.0 support.
    const profile = isServerVersionAtLeast('0.14.1') ? await getOrFetchProfile() : undefined;
    const folders = profile ? response.filter((folder) => folder.user_id === profile.id) : response;
    void localDbService.replaceFolders(folders, generation);

    return folders;
  }

  // NOTE: The backend deletes the subfolders and every chat in them too (`delete_contents` defaults to true).
  public async delete(id: string): Promise<void> {
    const generation = localDbService.getGeneration();
    await super.delete(id);
    void localDbService.deleteFolder(id, generation);
  }

  public async getSharedFolders(): Promise<Array<SharedFolderListItem>> {
    // NOTE: Open WebUI 0.14.1+ has no `/folders/shared`: `GET /folders/` lists own and shared folders,
    // with `write_access` in place of `permission`; remove with 0.14.0 support.
    if (isServerVersionAtLeast('0.14.1')) {
      const [folders, profile] = await Promise.all([
        getApiService().get<Array<FolderNameIdResponse>>(foldersApiConfig.listRoute),
        getOrFetchProfile(),
      ]);

      return folders
        .filter((folder) => folder.user_id !== profile.id)
        .map((folder) =>
          plainToInstance(SharedFolderListItem, {
            ...folder,
            permission: folder.write_access ? AccessPermission.WRITE : AccessPermission.READ,
          }),
        );
    }

    const response = await getApiService().get<Array<SharedFolderListItem>>(`${foldersApiConfig.route}/shared`);

    return response.map((item) => plainToInstance(SharedFolderListItem, item));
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
      // NOTE: Open WebUI puts unread chats first by default, which the app does not show; the local database
      // pages offline by `updated_at`, and the pages loaded online and offline must match.
      instanceToPlain(new GetFolderChatListRequest({ page, sortBy: 'updated_at' }), { exposeUnsetFields: false }),
    );

    const { chats } = plainToInstance(SharedFolderChatsResponse, response, {
      excludeExtraneousValues: true,
      enableImplicitConversion: true,
    });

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
