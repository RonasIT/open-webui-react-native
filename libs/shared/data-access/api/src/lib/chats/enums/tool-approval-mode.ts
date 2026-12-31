// NOTE: `params.tool_approval_mode` of a completion request. `ASK` makes the backend pause before
// every tool call and wait for the user; `AUTO` (Open WebUI 0.13.1+, when an admin enables it) pauses
// only before the calls its review finds risky or unclear; `FULL` runs the tools without asking.
export enum ToolApprovalMode {
  FULL = 'full',
  ASK = 'ask',
  AUTO = 'auto',
}
