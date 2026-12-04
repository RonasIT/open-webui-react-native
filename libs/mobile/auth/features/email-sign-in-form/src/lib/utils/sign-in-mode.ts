import { appStorageService } from '@open-webui-react-native/shared/data-access/storage';
import { SignInMode } from '../enums';

const getRememberedModes = (): Partial<Record<string, SignInMode>> => {
  try {
    return JSON.parse(appStorageService.signInModes.get() ?? '{}');
  } catch {
    return {};
  }
};

// NOTE: The mode the person last signed in with on this server wins while the server still offers it; otherwise
// LDAP comes first, as on the web.
export const getInitialSignInMode = (apiUrl: string, isLdapEnabled: boolean, isEmailEnabled: boolean): SignInMode => {
  const remembered = getRememberedModes()[apiUrl];

  if (remembered === SignInMode.EMAIL && isEmailEnabled) {
    return SignInMode.EMAIL;
  }

  return isLdapEnabled ? SignInMode.LDAP : SignInMode.EMAIL;
};

export const rememberSignInMode = (apiUrl: string, mode: SignInMode): void => {
  appStorageService.signInModes.set(JSON.stringify({ ...getRememberedModes(), [apiUrl]: mode }));
};
