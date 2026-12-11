import { useQueries } from '@tanstack/react-query';
import { teamsApiConfig } from './config';
import { TeamInfo } from './models';
import { teamsService } from './service';

// NOTE: A team that cannot be resolved (Teams off, deleted) is left out, so its grant keeps showing the id.
// Not persisted: an expected 404 on a query restored as pending is reported by the persister.
function useGetTeamsInfo(ids: Array<string>): Array<TeamInfo> {
  return useQueries({
    queries: ids.map((id) => ({
      queryKey: teamsApiConfig.getTeamInfoQueryKey(id),
      queryFn: () => teamsService.getTeamInfo(id),
      staleTime: 5 * 60 * 1000, // 5 minutes
      retry: false,
      meta: { persist: false },
    })),
    combine: (results) => results.flatMap(({ data }) => (data ? [data] : [])),
  });
}

export const teamsApi = {
  useGetTeamsInfo,
};
