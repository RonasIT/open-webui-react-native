import { Expose, Type } from 'class-transformer';

export class ChatMessageError {
  // NOTE: Raw server error (text or object), rendered via `getErrorMessage`.
  @Expose()
  public content?: unknown;

  constructor(error: Partial<ChatMessageError> = {}) {
    Object.assign(this, error);
  }
}

// NOTE: `chat:message:error` payload; no terminal `done` may follow it.
export class ChatMessageErrorData {
  @Expose()
  @Type(() => ChatMessageError)
  public error?: ChatMessageError;

  constructor(data: Partial<ChatMessageErrorData> = {}) {
    Object.assign(this, data);
  }
}
