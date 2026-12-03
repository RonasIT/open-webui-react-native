import { getLinkWithParamsGenerator } from '@open-webui-react-native/shared/utils/navigation';
import { ChatScreenParams, CustomHeadersScreenParams, FolderScreenParams } from './types';

const slug = '[id]';

const prefixes = {
  chat: 'chat',
  folder: 'folder',
};

const groups = {
  auth: '(auth)',
  main: '(main)',
};

export const navigationConfig = {
  auth: {
    root: groups.auth,
    signInToApi: 'sign-in-to-api',
    signIn: 'sign-in',
    customHeaders: getLinkWithParamsGenerator<CustomHeadersScreenParams>('custom-headers'),
    mfa: {
      verification: 'mfa-verification',
      authenticatorSetup: 'mfa-authenticator-setup',
      recoveryCodes: 'mfa-recovery-codes',
      recovery: 'mfa-recovery',
    },
  },
  main: {
    root: groups.main,
    settings: 'settings',
    chat: {
      index: prefixes.chat,
      create: 'create',
      archivedChats: 'archived-chats',
      searchArchivedChats: 'search-archived-chats',
      list: 'list',
      search: 'search',
      upsertFolder: 'upsert-folder',
      view: getLinkWithParamsGenerator<ChatScreenParams>(`${prefixes.chat}/${slug}`),
    },
    folder: {
      index: prefixes.folder,
      view: getLinkWithParamsGenerator<FolderScreenParams>(`${prefixes.folder}/${slug}`),
    },
  },
};
