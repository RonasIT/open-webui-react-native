import { InternalAxiosRequestConfig } from 'axios';

// NOTE: With an expired token Open WebUI does not always answer 401: `GET /api/config` answers 200 with the public
// config, without the features. So an expired token is renewed before the request is sent, not after its answer.
export const sessionRenewalInterceptor =
  (renewExpiredSession: () => Promise<boolean>) =>
  async (request: InternalAxiosRequestConfig): Promise<InternalAxiosRequestConfig> => {
    await renewExpiredSession();

    return request;
  };
