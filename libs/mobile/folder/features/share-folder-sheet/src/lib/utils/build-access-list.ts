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
): string => {
  const principalsByType: Partial<Record<PrincipalType, Array<Group | TeamInfo | UserInfo>>> = {
    [PrincipalType.GROUP]: groups,
    [PrincipalType.TEAM]: teams,
    [PrincipalType.USER]: users,
  };

  return (principalsByType[principalType] ?? []).find((principal) => principal.id === principalId)?.name ?? principalId;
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

    items.push({
      id: grant.principalId,
      name: getPrincipalName(grant, principals),
      principalType: grant.principalType,
      permission: grant.permission,
    });
  });

  return items;
};
