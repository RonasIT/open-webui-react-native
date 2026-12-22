import { plainToInstance } from 'class-transformer';
import { getApiService } from '@open-webui-react-native/shared/data-access/api-client';
import { isServerVersionAtLeast } from '../app-configuration/utils/is-server-version-at-least';
import { terminalsApiConfig } from './config';
import { Terminal } from './models';

class TerminalsService {
  public async getTerminals(): Promise<Array<Terminal>> {
    // NOTE: Open WebUI 0.12.0–0.13.4 lists Terminals at /v1/terminals/, 0.13.5+ at /v1/machines/ with the same rows
    // and answers the old path with its web page (200), which is read as no Terminals; remove with 0.13.4 support.
    const route = isServerVersionAtLeast('0.13.5') ? terminalsApiConfig.machinesRoute : terminalsApiConfig.route;
    // NOTE: No toast: a failed list only hides the Terminal button.
    const response = await getApiService().get<unknown>(`${route}/`, { skipToast: true });

    if (!Array.isArray(response)) {
      return [];
    }

    return plainToInstance(Terminal, response, { excludeExtraneousValues: true });
  }
}

export const terminalsService = new TerminalsService();
