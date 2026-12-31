import { TerminalFile } from '@open-webui-react-native/shared/data-access/api';

// NOTE: Open WebUI's file navigator hides dot names and lists folders first; the Terminal sends neither order.
export const getSortedVisibleTerminalFiles = (files: Array<TerminalFile>): Array<TerminalFile> =>
  files
    .filter(({ name }) => !name.startsWith('.'))
    .sort(
      (first, second) =>
        Number(second.isDirectory) - Number(first.isDirectory) || first.name.localeCompare(second.name),
    );
