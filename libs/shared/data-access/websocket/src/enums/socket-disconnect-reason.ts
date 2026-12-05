// NOTE: `reason` of a `disconnect` event when the app or the server closed the socket on purpose. Socket.IO does not
// retry these, so the app does not either (`SocketService.init`).
export enum SocketDisconnectReason {
  IO_CLIENT_DISCONNECT = 'io client disconnect',
  IO_SERVER_DISCONNECT = 'io server disconnect',
}
