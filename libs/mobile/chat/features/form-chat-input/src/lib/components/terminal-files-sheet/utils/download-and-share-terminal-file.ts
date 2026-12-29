import { Directory, File, Paths } from 'expo-file-system';
import { fileSystemService } from '@open-webui-react-native/mobile/shared/data-access/file-system-service';

// NOTE: A download resolves on any HTTP status, so an error page is stopped here before the share sheet. `canShare`
// is asked once the file is downloaded: a sheet closed during the download opens no share sheet over the chat.
export const downloadAndShareTerminalFile = async (
  url: string,
  fileName: string,
  canShare: () => boolean,
): Promise<void> => {
  // NOTE: Each download has its own folder, so an abandoned one cannot delete a newer download of the same file.
  const directory = new Directory(Paths.cache, `terminal-share-${Date.now()}`);
  const file = new File(directory, fileName);

  try {
    directory.create();
    const { status } = await fileSystemService.downloadFile(url, file.uri);

    if (status < 200 || status >= 300) {
      throw new Error(`The Terminal answered ${status}`);
    }

    if (canShare()) {
      await fileSystemService.shareAsync(file.uri, fileName);
    }
  } finally {
    if (directory.exists) {
      directory.delete();
    }
  }
};
