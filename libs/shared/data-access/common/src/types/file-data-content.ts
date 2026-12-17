import type { FileProcessStatus } from '../enums';

export type FileDataContent = {
  content: string;
  // NOTE: Set on a document uploaded with processing; absent on an image or a file that was never processed.
  status?: FileProcessStatus;
  error?: string;
};
