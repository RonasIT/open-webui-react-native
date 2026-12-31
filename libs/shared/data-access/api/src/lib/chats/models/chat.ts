import { BaseEntity } from '@ronas-it/rtkq-entity-api';
import { Expose, Transform, Type } from 'class-transformer';
import {
  AttachedChat,
  AttachedFile,
  AttachedKnowledgeCollection,
  AttachedWebpage,
  FileType,
} from '@open-webui-react-native/shared/data-access/common';
import { readTerminalId } from '../../terminals/utils/read-terminal-id';
import { History } from './history';

export class Chat extends BaseEntity<string> {
  @Expose()
  public title: string;

  @Expose()
  public models: Array<string>;

  @Expose()
  @Type(() => History)
  public history: History;

  @Expose()
  public timestamp: number;

  @Expose()
  public params?: Record<string, any>;

  @Expose()
  @Type(() => AttachedFile, {
    discriminator: {
      property: 'type',
      subTypes: [
        { value: AttachedFile, name: FileType.FILE },
        { value: AttachedKnowledgeCollection, name: FileType.COLLECTION },
        { value: AttachedChat, name: FileType.CHAT },
        { value: AttachedWebpage, name: FileType.TEXT },
      ],
    },
    keepDiscriminatorProperty: true,
  })
  public files?: Array<AttachedFile | AttachedKnowledgeCollection | AttachedChat | AttachedWebpage>;

  @Expose()
  public tags?: Array<string>;

  // NOTE: `null` once the person removed the Terminal. A request sets only one of the two fields, chosen by the server
  // version in `getVersionedTerminalId`.
  @Expose({ name: 'terminal_id' })
  @Transform(readTerminalId, { toClassOnly: true })
  public terminalId?: string | null;

  @Expose({ name: 'machine_id', toPlainOnly: true })
  public machineId?: string | null;

  @Expose({ name: 'working_directory', toPlainOnly: true })
  public workingDirectory?: string;

  constructor(chat: Partial<Chat>) {
    super();
    Object.assign(this, chat);
  }
}
