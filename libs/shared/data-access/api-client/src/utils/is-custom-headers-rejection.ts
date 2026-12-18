import { AxiosHeaders, HttpStatusCode, InternalAxiosRequestConfig, isAxiosError } from 'axios';
import { authState$, CustomHeader } from '@open-webui-react-native/shared/data-access/auth';
import { isCloudflareAccessError } from './is-cloudflare-access-error';
import { isOpenWebUiUnauthorized } from './is-open-webui-unauthorized';
import type { AxiosError } from 'axios';

const requestSentCustomHeaders = (
  config: InternalAxiosRequestConfig | undefined,
  headers: Array<CustomHeader>,
): boolean => {
  if (!config?.headers || !headers.length) {
    return false;
  }

  const requestHeaders = AxiosHeaders.from(config.headers);

  return headers.every(({ name, value }) => requestHeaders.get(name) === value);
};

// NOTE: A bound set of custom headers was on the request; the proxy refused before Open WebUI saw it.
export const isCustomHeadersRejection = (error: unknown): boolean => {
  if (!isAxiosError(error) || error.response?.status !== HttpStatusCode.Unauthorized) {
    return false;
  }

  if (isCloudflareAccessError(error) || isOpenWebUiUnauthorized(error)) {
    return false;
  }

  const { serverUrl, headers } = authState$.customHeaders.get();

  return !!serverUrl && headers.length > 0;
};

export const isCurrentCustomHeadersRejection = (error: AxiosError): boolean => {
  if (!isCustomHeadersRejection(error)) {
    return false;
  }

  return requestSentCustomHeaders(error.config, authState$.customHeaders.get().headers);
};
