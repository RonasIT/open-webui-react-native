import { queryClient } from '@open-webui-react-native/shared/data-access/query-client';
import { appConfigurationApiConfig } from '../../app-configuration/config';
import { Configuration } from '../../app-configuration/models';
import { terminalsApiConfig } from '../config';
import { Terminal } from '../models';
import { getSelectableTerminals } from './get-selectable-terminals';

// NOTE: Requests carry only a Terminal the chat input shows: one dropped from the list or a failed list would be sent
// unseen, and the server answers 503 to a Terminal the person lost access to.
export function getCachedSelectableTerminals(): Array<Terminal> {
  const configuration = queryClient.getQueryData<Configuration>(appConfigurationApiConfig.getConfigQueryKey);
  const terminalsState = queryClient.getQueryState<Array<Terminal>>(
    terminalsApiConfig.getTerminalsQueryKey(configuration?.version),
  );

  return getSelectableTerminals(terminalsState?.data, terminalsState?.status === 'error');
}
