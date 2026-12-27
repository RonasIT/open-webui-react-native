import { isServerVersionAtLeast } from '../../app-configuration/utils/is-server-version-at-least';
import { terminalsApiConfig } from '../config';

// NOTE: Open WebUI 0.12.0–0.13.4 serves Terminals at /v1/terminals/, 0.13.5+ at /v1/machines/ and answers the old
// path with its web page (200); remove with 0.13.4 support.
export const getTerminalsRoute = (): string =>
  isServerVersionAtLeast('0.13.5') ? terminalsApiConfig.machinesRoute : terminalsApiConfig.route;
