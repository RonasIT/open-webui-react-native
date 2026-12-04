import { onlineManager } from '@tanstack/react-query';
import { instanceToPlain, plainToInstance } from 'class-transformer';
import { isUndefined, omitBy } from 'lodash-es';
import { getApiService, getRequestHeaders, RequestOptions } from '@open-webui-react-native/shared/data-access/api-client';
import { authState$ } from '@open-webui-react-native/shared/data-access/auth';
import { localDbService, LocalProfile } from '@open-webui-react-native/shared/data-access/local-db';
import { getApiUrl } from '@open-webui-react-native/shared/utils/config';
import { authApiConfig } from './config';
import { SignInResponse, SignInRequest, SignInWithLdapRequest, UpdateProfileRequest, UpdatePasswordRequest } from './models';

async function signIn(path: string, body: object): Promise<SignInResponse> {
  const response: SignInResponse = await getApiService().post(`${authApiConfig.route}/${path}`, body);

  if (response.token) {
    authState$.signIn(response.token);
  }

  return plainToInstance(SignInResponse, response);
}

class AuthService {
  public async signInWithEmailPassword(request: SignInRequest): Promise<SignInResponse> {
    return signIn('signin', request);
  }

  // NOTE: Open WebUI answers LDAP sign-in with the same shapes as email sign-in, MFA and pending included.
  public async signInWithLdap(request: SignInWithLdapRequest): Promise<SignInResponse> {
    return signIn('ldap', instanceToPlain(new SignInWithLdapRequest(request)));
  }

  // NOTE: Logout clears the token before the interceptor runs, so the header is taken here while it is still stored.
  public async signOut(): Promise<void> {
    const headers = getRequestHeaders(`${getApiUrl()}/api/${authApiConfig.route}/signout`);
    const params = { skipToast: true };

    try {
      await getApiService().post(`${authApiConfig.route}/signout`, undefined, { params, headers });
    } catch (error) {
      // Fallback for Open WebUI < 0.6.23 (before PR #24420), where /signout was GET.
      if ((error as { response?: { status?: number } })?.response?.status === 405) {
        await getApiService().get(`${authApiConfig.route}/signout`, params, { headers });

        return;
      }
      throw error;
    }
  }

  public async getProfile(requestOptions?: RequestOptions): Promise<SignInResponse> {
    if (!onlineManager.isOnline()) {
      const stored = await localDbService.getProfile();

      if (stored) {
        return plainToInstance(SignInResponse, stored);
      }
    }

    const generation = localDbService.getGeneration();
    const response = await getApiService().get<LocalProfile>(`${authApiConfig.route}/`, undefined, requestOptions);
    void localDbService.saveProfile(response, generation);

    return plainToInstance(SignInResponse, response);
  }

  // NOTE: Open WebUI writes the whole profile form, so the fields the app does not edit are sent back as stored.
  public async updateProfile(request: UpdateProfileRequest): Promise<UpdateProfileRequest> {
    const { bio, gender, dateOfBirth } = await this.getProfile();
    const response: UpdateProfileRequest = await getApiService().post(
      `${authApiConfig.route}/update/profile`,
      instanceToPlain(new UpdateProfileRequest({ bio, gender, dateOfBirth, ...omitBy(request, isUndefined) })),
    );

    return plainToInstance(UpdateProfileRequest, response);
  }

  public async updatePassword(request: UpdatePasswordRequest): Promise<void> {
    await getApiService().post(`${authApiConfig.route}/update/password`, instanceToPlain(request));
  }
}

export const authService = new AuthService();
