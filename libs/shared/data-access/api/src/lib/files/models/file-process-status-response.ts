import { Expose } from 'class-transformer';
import { FileProcessStatus } from '../enums';

export class FileProcessStatusResponse {
  @Expose()
  public status: FileProcessStatus;

  constructor(model: Partial<FileProcessStatusResponse>) {
    Object.assign(this, model);
  }
}
