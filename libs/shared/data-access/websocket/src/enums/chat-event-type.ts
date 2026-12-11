export enum ChatEventType {
  COMPLETION = 'chat:completion',
  // NOTE: Since Open WebUI 0.11.1 the assistant text streams as incremental Responses-API delta
  // events under this type instead of full snapshots under `chat:completion`. Older backends
  // never emit it, so both event types are handled side by side.
  RESPONSE_COMPLETION = 'response:completion',
  // NOTE: Sent instead of a terminal `chat:completion` when the provider request fails.
  MESSAGE_ERROR = 'chat:message:error',
  TITLE = 'chat:title',
  STATUS = 'status',
  FILES = 'files',
  // NOTE: Since Open WebUI 0.12 generated images (native `generate_image` / `edit_image` tools and
  // images streamed by image models) arrive under this type. Older backends and legacy function
  // calling still send `files` with the same payload shape, so both event types are handled the same way.
  MESSAGE_FILES = 'chat:message:files',
  MESSAGE_FOLLOW_UPS = 'chat:message:follow_ups',
  // NOTE: Since Open WebUI 0.12 an MCP server can ask the person a question in the middle of a tool call.
  // The backend sends it as a socket.io call and waits for the acknowledgement; `INTERACTION_DONE`
  // names a question that is over, whatever its outcome.
  ELICITATION_REQUEST = 'request:elicitation',
  INTERACTION_DONE = 'request:interaction:done',
}
