import { Expose, Type } from 'class-transformer';
import { MessageSource } from '@open-webui-react-native/shared/data-access/common';
import { ChatCompletionOutputContentPart } from './chat-completion-output-content-part';
import { ChatCompletionOutputFile } from './chat-completion-output-file';

export class ChatCompletionOutputItem {
  @Expose()
  public type?: string;

  // NOTE: Kept faithful to the Responses-API item shape so the open chat can render tool calls /
  // reasoning from the stream.
  @Expose()
  public id?: string;

  @Expose()
  public role?: string;

  @Expose()
  public status?: string;

  // NOTE: Set on `function_call` items only. `callId` is what identifies the call to the
  // `.../resolve` endpoint, `name`/`toolArguments` are what the approval UI shows the user.
  @Expose({ name: 'call_id' })
  public callId?: string;

  @Expose()
  public name?: string;

  @Expose({ name: 'arguments' })
  public toolArguments?: string;

  // NOTE: Set by the backend when the user allowed the call. Modelled so it survives the chat being
  // saved back — the client posts the whole history, and what the models drop is dropped on the
  // server too.
  @Expose()
  public approved?: boolean;

  @Expose()
  @Type(() => ChatCompletionOutputContentPart)
  public content?: Array<ChatCompletionOutputContentPart>;

  // NOTE: Set on `function_call_output` items only — the tool's own result, as parts of type
  // `input_text` (plus `input_image` parts that exist for the model and carry no user-visible
  // text). Unrelated to the `output` array these items live in.
  @Expose()
  @Type(() => ChatCompletionOutputContentPart)
  public output?: Array<ChatCompletionOutputContentPart>;

  @Expose()
  @Type(() => ChatCompletionOutputFile)
  public files?: Array<ChatCompletionOutputFile>;

  // NOTE: Fields of `reasoning` items. Those not shown are modelled so `prepareOutputForSave` keeps them.
  @Expose()
  @Type(() => ChatCompletionOutputContentPart)
  public summary?: Array<ChatCompletionOutputContentPart> | null;

  @Expose()
  public duration?: number;

  @Expose({ name: 'started_at' })
  public startedAt?: number;

  @Expose({ name: 'ended_at' })
  public endedAt?: number;

  @Expose()
  public attributes?: Record<string, unknown>;

  @Expose({ name: 'start_tag' })
  public startTag?: string;

  @Expose({ name: 'end_tag' })
  public endTag?: string;

  @Expose({ name: 'reasoning_details' })
  public reasoningDetails?: unknown;

  constructor(outputItem: Partial<ChatCompletionOutputItem> = {}) {
    Object.assign(this, outputItem);
  }
}

export class ChatCompletionChunk {
  @Expose()
  public id: string;

  @Expose()
  public content: string;

  @Expose()
  @Type(() => ChatCompletionOutputItem)
  public output?: Array<ChatCompletionOutputItem>;

  @Expose()
  public created?: number;

  @Expose()
  public model?: string;

  @Expose()
  public object?: string;

  @Expose()
  public done?: boolean;

  // NOTE: Provider error (shape is the provider's); also saved to history as `error.content`.
  @Expose()
  public error?: unknown;

  @Expose()
  public title?: string;

  @Expose()
  @Type(() => MessageSource)
  public sources?: Array<MessageSource>;

  constructor(chatCompletionChunk: Partial<ChatCompletionChunk>) {
    Object.assign(this, chatCompletionChunk);
  }
}
