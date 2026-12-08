// NOTE: `mode` is copied from the MCP request and can be missing, so only `URL` is told apart on
// purpose: anything else is a form, the same as in the Open WebUI web client.
export enum ElicitationMode {
  FORM = 'form',
  URL = 'url',
}
