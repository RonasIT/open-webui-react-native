import { Configuration } from '@open-webui-react-native/shared/data-access/api';

// NOTE: `version` is not checked: Open WebUI newer than 0.14.3 sends it only to a signed-in person.
// Every version since 0.2.0 sends `features.auth` before sign-in; another service's JSON may have only a `name`.
export const isOpenWebUiConfig = (config?: Configuration): config is Configuration =>
  Boolean(config?.name) && config?.features?.auth !== undefined;
