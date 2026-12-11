import {
  AccessGrant,
  AccessPermission,
  Group,
  PrincipalType,
  TeamInfo,
  UserInfo,
} from '@open-webui-react-native/shared/data-access/api';
import { AccessListItem } from '../types';

interface BuildAccessListArgs {
  grants: Array<AccessGrant>;
  groups: Array<Group>;
  teams: Array<TeamInfo>;
  users: Array<UserInfo>;
}

const getPrincipalName = (
  { principalType, principalId }: AccessGrant,
  { groups, teams, users }: Omit<BuildAccessListArgs, 'grants'>,
): string | undefined => {
  const principalsByType: Partial<Record<PrincipalType, Array<Group | TeamInfo | UserInfo>>> = {
    [PrincipalType.GROUP]: groups,
    [PrincipalType.TEAM]: teams,
    [PrincipalType.USER]: users,
  };

  return (principalsByType[principalType] ?? []).find((principal) => principal.id === principalId)?.name;
};

export const buildAccessList = ({ grants, ...principals }: BuildAccessListArgs): Array<AccessListItem> => {
  const items: Array<AccessListItem> = [];

  grants.forEach((grant) => {
    if (grant.principalType === PrincipalType.ANYONE) {
      return;
    }

    const existing = items.find((item) => item.id === grant.principalId && item.principalType === grant.principalType);

    if (existing) {
      if (grant.permission === AccessPermission.WRITE) {
        existing.permission = AccessPermission.WRITE;
      }

      return;
    }

    const name = getPrincipalName(grant, principals);

    // NOTE: A team the server no longer returns (Teams turned off, or the team deleted) is hidden,
    // as the web folder overview does; its grant is kept and saved back untouched.
    if (!name && grant.principalType === PrincipalType.TEAM) {
      return;
    }

    items.push({
      id: grant.principalId,
      name: name ?? grant.principalId,
      principalType: grant.principalType,
      permission: grant.permission,
    });
  });

  return items;
};
