import { Expose } from 'class-transformer';
import { FileProcessStatus } from '@open-webui-react-native/shared/data-access/common';

export class ProcessStatusResponse {
  @Expose()
  public status: FileProcessStatus;

  // NOTE: Open WebUI 0.14.0+: why a failed file could not be read.
  @Expose()
  public error?: string;

  constructor(model: Partial<ProcessStatusResponse>) {
    Object.assign(this, model);
  }
}
