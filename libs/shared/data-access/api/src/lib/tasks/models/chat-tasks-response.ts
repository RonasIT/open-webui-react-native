import { Expose } from 'class-transformer';

export class ChatTasksResponse {
  @Expose({ name: 'task_ids' })
  public taskIds?: Array<string>;

  @Expose({ name: 'run_ids' })
  public runIds?: Array<string>;

  constructor(data: Partial<ChatTasksResponse> = {}) {
    Object.assign(this, data);
  }
}
