import { plainToInstance } from 'class-transformer';
import { getApiService } from '@open-webui-react-native/shared/data-access/api-client';
import { teamsApiConfig } from './config';
import { TeamInfo } from './models';

class TeamsService {
  // NOTE: Open WebUI 0.14.0+. With Teams off, or a deleted team, the server answers 404 and the caller
  // falls back to the team's id: an expected answer, so neither a toast nor a Sentry event.
  public async getTeamInfo(id: string): Promise<TeamInfo> {
    const response = await getApiService().get<TeamInfo>(`${teamsApiConfig.route}/id/${id}/info`, {
      skipToast: true,
      skipSentryReport: true,
    });

    return plainToInstance(TeamInfo, response, {
      excludeExtraneousValues: true,
      enableImplicitConversion: true,
    });
  }
}

export const teamsService = new TeamsService();
