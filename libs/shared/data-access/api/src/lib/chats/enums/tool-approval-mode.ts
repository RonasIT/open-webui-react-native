// NOTE: `params.tool_approval_mode` of a completion request. `ASK` makes the backend pause before
// every tool call and wait for the user; `FULL` runs the tools without asking.
export enum ToolApprovalMode {
  FULL = 'full',
  ASK = 'ask',
}
