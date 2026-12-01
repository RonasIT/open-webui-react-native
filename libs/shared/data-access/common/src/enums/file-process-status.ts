// NOTE: `processing` exists only from Open WebUI 0.12.4; older servers go `pending` → `completed`/`failed`.
export enum FileProcessStatus {
  PENDING = 'pending',
  PROCESSING = 'processing',
  COMPLETED = 'completed',
  FAILED = 'failed',
}
