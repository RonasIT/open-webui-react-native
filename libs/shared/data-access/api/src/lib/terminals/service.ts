import { plainToInstance } from 'class-transformer';
import { getApiService } from '@open-webui-react-native/shared/data-access/api-client';
import { CwdResponse, Terminal, TerminalFile } from './models';
import { TerminalSession } from './types';
import { getTerminalFilesRoute, getTerminalsRoute } from './utils';

class TerminalsService {
  public async getTerminals(): Promise<Array<Terminal>> {
    // NOTE: No toast: a failed list only hides the Terminal button.
    const response = await getApiService().get<unknown>(`${getTerminalsRoute()}/`, { skipToast: true });

    if (!Array.isArray(response)) {
      return [];
    }

    return plainToInstance(Terminal, response, { excludeExtraneousValues: true });
  }

  // NOTE: The file browser shows its own error instead of a toast, here and in the two reads below.
  public async getCwd(session: TerminalSession): Promise<CwdResponse> {
    const response = await getApiService().get<object>(`${getTerminalFilesRoute(session)}/cwd`, { skipToast: true });

    return plainToInstance(CwdResponse, response, { excludeExtraneousValues: true });
  }

  public async getFiles(session: TerminalSession, directory: string): Promise<Array<TerminalFile>> {
    const response = await getApiService().get<{ entries?: Array<object> }>(`${getTerminalFilesRoute(session)}/list`, {
      directory,
      skipToast: true,
    });

    return plainToInstance(TerminalFile, response.entries ?? [], {
      excludeExtraneousValues: true,
      enableImplicitConversion: true,
    });
  }

  public async getFileContent(session: TerminalSession, path: string): Promise<string> {
    const response = await getApiService().get<{ content?: string }>(`${getTerminalFilesRoute(session)}/read`, {
      path,
      skipToast: true,
    });

    return response.content ?? '';
  }
}

export const terminalsService = new TerminalsService();
