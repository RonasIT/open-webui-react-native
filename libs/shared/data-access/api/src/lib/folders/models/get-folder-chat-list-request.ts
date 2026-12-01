import { Expose } from 'class-transformer';

export class GetFolderChatListRequest {
  @Expose({ name: 'folder_id' })
  public folderId: string;

  @Expose()
  public page: number;

  @Expose({ name: 'sort_by' })
  public sortBy?: 'updated_at';

  constructor(request: Partial<GetFolderChatListRequest> = {}) {
    Object.assign(this, request);
  }
}
