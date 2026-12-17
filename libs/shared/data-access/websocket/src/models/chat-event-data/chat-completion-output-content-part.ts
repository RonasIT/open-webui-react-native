import { Expose } from 'class-transformer';
import { ChatCompletionOutputPartType } from '../../enums/chat-completion-output-part-type';

// NOTE: The completion stream delivers assistant text inside an `output` array (Responses API
// format); chats saved by older servers keep a flat `content` string instead. Each `message`
// item carries `content` parts of type `output_text`.
export class ChatCompletionOutputContentPart {
  @Expose()
  public type?: ChatCompletionOutputPartType;

  @Expose()
  public text?: string;
}
