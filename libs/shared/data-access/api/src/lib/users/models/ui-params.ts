import { Expose } from 'class-transformer';
import { ModelControlChoices } from '../../ai-models/models/model-control-choices';
import { ToolApprovalMode } from '../../chats/enums/tool-approval-mode';

export class UiParams {
  @Expose({ name: 'model_controls' })
  public modelControls?: Record<string, ModelControlChoices>;

  // NOTE: The mode last picked on the web, its default for chats without their own.
  @Expose({ name: 'tool_approval_mode' })
  public toolApprovalMode?: ToolApprovalMode;

  constructor(model: Partial<UiParams>) {
    Object.assign(this, model);
  }
}
