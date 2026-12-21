import { useState } from 'react';
import { fileSystemService } from '@open-webui-react-native/mobile/shared/data-access/file-system-service';
import { ToastService } from '@open-webui-react-native/shared/utils/toast-service';
import { settingsApiConfig } from '../config';

interface UseExportAllChatsResult {
  isExporting: boolean;
  exportAllChats: () => Promise<void>;
}

export const useExportAllChats = (): UseExportAllChatsResult => {
  const [isExporting, setIsExporting] = useState(false);
  const { exportAllChatsApiURL, exportFileName } = settingsApiConfig;

  const exportAllChats = async (): Promise<void> => {
    setIsExporting(true);

    try {
      const responseText = await fileSystemService.downloadText(exportAllChatsApiURL);

      if (responseText === null) {
        ToastService.showError();

        return;
      }

      // NOTE: `/api/v1/chats/all` streams one chat per line (NDJSON); the web client's import expects a JSON array.
      const chats = responseText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .join(',');

      await fileSystemService.shareJsonFile(exportFileName, `[${chats}]`);
    } catch {
      ToastService.showError();
    } finally {
      setIsExporting(false);
    }
  };

  return { isExporting, exportAllChats };
};
