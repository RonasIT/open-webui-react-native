export interface ShellControlMessage {
  type: string;
  // NOTE: Only in an `output` message: where the frame that follows it lies in the Shell's output, in bytes.
  start?: number;
  end?: number;
}
