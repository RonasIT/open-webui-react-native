import { i18n } from '@ronas-it/react-native-common-modules/i18n';
import { get } from 'lodash-es';
import { isNonEmptyString } from '@open-webui-react-native/shared/utils/strings';

// NOTE: Mirrors the web app's `getErrorMessage` (`src/lib/apis/openai/index.ts`): the first
// non-empty string among the error's nested shapes, in the web app's priority order.
const ERROR_MESSAGE_PATHS = [
  'detail.error.message',
  'detail.message',
  'detail.content',
  'detail.error',
  'detail',
  'error.message',
  'error.content',
  'error',
  'message',
  'content',
];

export function getErrorMessage(error: unknown): string {
  if (isNonEmptyString(error)) {
    return error;
  }

  for (const path of ERROR_MESSAGE_PATHS) {
    const value: unknown = get(error, path);

    if (isNonEmptyString(value)) {
      return value;
    }
  }

  return i18n.t('SHARED.API_ERRORS.TEXT_SERVER_CONNECTION_FAILED');
}
