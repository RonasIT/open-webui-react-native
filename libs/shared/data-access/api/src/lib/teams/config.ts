export const teamsApiConfig = {
  route: 'v1/teams',
  getTeamInfoQueryKey: (id: string): Array<string> => ['teams', 'info', id],
};
