import { getApiUrl } from '@open-webui-react-native/shared/utils/config';
import { TerminalSession } from '../types';
import { getTerminalFilesRoute } from './get-terminal-files-route';

// NOTE: `files/view` answers with any file's own bytes and type (`files/read` refuses binaries, 415). `v` is the
// file's change time: expo-image caches by URL, so without it an edited image shows its old copy.
export const getTerminalFileUrl = (session: TerminalSession, path: string, version?: number): string => {
  const url = `${getApiUrl()}/api/${getTerminalFilesRoute(session)}/view?path=${encodeURIComponent(path)}`;

  return version === undefined ? url : `${url}&v=${version}`;
};
