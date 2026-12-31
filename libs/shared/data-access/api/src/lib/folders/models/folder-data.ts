import { Expose, plainToInstance, Transform } from 'class-transformer';
import { AttachedFile, FileType } from '@open-webui-react-native/shared/data-access/common';
import { Knowledge } from '../../knowledge/models/knowledge';
import { readTerminalId } from '../../terminals/utils/read-terminal-id';

export class FolderData {
  @Expose({ name: 'system_prompt' })
  public systemPrompt?: string;

  @Expose()
  @Transform(({ value }) =>
    value?.map((item: any) =>
      item.type === FileType.FILE ? plainToInstance(AttachedFile, item) : plainToInstance(Knowledge, item),
    ),
  )
  public files?: Array<AttachedFile | Knowledge>;

  @Expose({ name: 'terminal_id' })
  @Transform(readTerminalId, { toClassOnly: true })
  public terminalId?: string | null;

  constructor(folderData: Partial<FolderData>) {
    Object.assign(this, folderData);
  }
}
