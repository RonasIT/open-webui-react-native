import { isAxiosError } from 'axios';

// NOTE: Open WebUI answers 401 with a JSON body (`detail`). A proxy in front answers with HTML or an empty body.
export const isOpenWebUiUnauthorized = (error: unknown): boolean => {
  if (!isAxiosError(error)) {
    return false;
  }

  const data = error.response?.data;

  return typeof data === 'object' && data !== null && 'detail' in data;
};
