import { Expose } from 'class-transformer';
import { FileProcessStatus } from '@open-webui-react-native/shared/data-access/common';

export class ProcessStatusResponse {
  @Expose()
  public status: FileProcessStatus;

  constructor(model: Partial<ProcessStatusResponse>) {
    Object.assign(this, model);
  }
}
