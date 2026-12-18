// NOTE: The fields of Open WebUI 0.14.1+ `FolderNameIdResponse` that tell a shared folder and its access.
// eslint-disable-next-line @typescript-eslint/naming-convention -- keys mirror the server JSON
export type FolderNameIdResponse = { id: string; user_id: string; write_access: boolean };
