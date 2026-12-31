import { i18n } from '@ronas-it/react-native-common-modules/i18n';
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, FileHandle, FileMode, Paths } from 'expo-file-system';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

import { getRequestHeaders } from '@open-webui-react-native/shared/data-access/api-client';
import { isDataUri } from '@open-webui-react-native/shared/utils/files';
import { ToastService } from '@open-webui-react-native/shared/utils/toast-service';
import { FileExtension, MimeType, UtiType } from './enums';

export class FileSystemService {
  private _cacheDirectory = new Directory(Paths.cache);

  public async convertToBase64(uri: string): Promise<string> {
    const base64 = await FileSystem.readAsStringAsync(uri, {
      encoding: FileSystem.EncodingType.Base64,
    });

    return base64;
  }

  public async shareTextFile(fileName: string, content: string): Promise<void> {
    const fileUri = this.createTemporaryFile(fileName, content, FileExtension.TXT);

    try {
      await this.shareAsync(fileUri, fileName, MimeType.TXT, UtiType.TXT);
    } finally {
      this.deleteFile(fileUri);
    }
  }

  public async pickFile(options?: DocumentPicker.DocumentPickerOptions): Promise<DocumentPicker.DocumentPickerResult> {
    return await DocumentPicker.getDocumentAsync({
      type: '*/*',
      ...options,
    });
  }

  public async downloadFile(uri: string, fileURI: string): Promise<FileSystem.FileSystemDownloadResult> {
    const headers = getRequestHeaders(uri);

    return await FileSystem.downloadAsync(uri, fileURI, headers ? { headers } : undefined);
  }

  // NOTE: `mimeType` / `utiType` are plain strings rather than the enums because files produced by
  // a tool carry whatever type their source system reported, which the app cannot enumerate.
  public async shareAsync(fileUri: string, fileName: string, mimeType?: string, utiType?: string): Promise<void> {
    const isAvailable = await Sharing.isAvailableAsync();

    if (isAvailable) {
      await Sharing.shareAsync(fileUri, {
        dialogTitle: i18n.t('SHARED.FILE_SYSTEM_SERVICE.TEXT_SHARE', { fileName }),
        mimeType,
        UTI: utiType,
      });
    } else {
      ToastService.showError(i18n.t('SHARED.FILE_SYSTEM_SERVICE.TEXT_SHARING_IS_NOT_AVAILABLE'));
    }
  }

  public async shareJsonFile(fileName: string, content: string): Promise<void> {
    const fileUri = this.createTemporaryFile(fileName, content, FileExtension.JSON);

    try {
      await this.shareAsync(fileUri, fileName, MimeType.JSON, UtiType.JSON);
    } finally {
      this.deleteFile(fileUri);
    }
  }

  public async downloadAndShareNdjsonAsJsonArray(uri: string, fileName: string): Promise<void> {
    const source = new File(this._cacheDirectory, `download-${Date.now()}`);
    const destination = new File(this._cacheDirectory, `${fileName}.${FileExtension.JSON}`);

    try {
      const downloadedFile = await this.downloadFile(uri, source.uri);

      if (downloadedFile.status < 200 || downloadedFile.status >= 300) {
        ToastService.showError();

        return;
      }

      destination.create({ overwrite: true });
      await this.convertNdjsonToJsonArray(source, destination);
      await this.shareAsync(destination.uri, fileName, MimeType.JSON, UtiType.JSON);
    } finally {
      this.deleteFile(source.uri);
      this.deleteFile(destination.uri);
    }
  }

  public async downloadAndShareFile(
    uri: string,
    fileName: string,
    mimeType: MimeType,
    utiType: UtiType,
  ): Promise<void> {
    const fileUri = `${FileSystem.documentDirectory}${fileName}`;
    const downloadedFile = await this.downloadFile(uri, fileUri);

    await this.shareAsync(downloadedFile.uri, fileName, mimeType, utiType);
  }

  // NOTE: For a file the app did not create — a tool result fetched from the server, or one the
  // tool inlined as a base64 data URI. Cached only for as long as the share sheet needs it.
  public async shareExternalFile(source: string, fileName: string, options?: { mimeType?: string }): Promise<void> {
    const fileUri = `${FileSystem.cacheDirectory}${fileName}`;

    if (isDataUri(source)) {
      await FileSystem.writeAsStringAsync(fileUri, source.slice(source.indexOf(',') + 1), {
        encoding: FileSystem.EncodingType.Base64,
      });
    } else {
      await this.downloadFile(source, fileUri);
    }

    try {
      await this.shareAsync(fileUri, fileName, options?.mimeType);
    } finally {
      this.deleteFile(fileUri);
    }
  }

  private async convertNdjsonToJsonArray(source: File, destination: File): Promise<void> {
    const reader = source.open(FileMode.ReadOnly);
    let writer: FileHandle | undefined;

    try {
      writer = destination.open(FileMode.WriteOnly);
      const chunkSize = 64 * 1024;
      const output = new Uint8Array(chunkSize + 1);
      const lineFeed = '\n'.charCodeAt(0);
      const comma = ','.charCodeAt(0);
      let atLineStart = true;
      let hasRecord = false;

      await writer.writeBytes(Uint8Array.of('['.charCodeAt(0)));

      while (true) {
        const chunk = await reader.readBytes(chunkSize);

        if (!chunk.length) {
          break;
        }

        // NOTE: A record may span chunks. Copy runs of UTF-8 bytes and only insert a comma
        // when the next non-empty line starts, even if its newline was in the previous chunk.
        let length = 0;
        let start = 0;

        while (start < chunk.length) {
          if (atLineStart) {
            while (start < chunk.length && chunk[start] <= 32) {
              start++;
            }

            if (start === chunk.length) {
              break;
            }

            if (hasRecord) {
              output[length++] = comma;
            }

            hasRecord = true;
          }

          const newline = chunk.indexOf(lineFeed, start);
          const end = newline === -1 ? chunk.length : newline;

          output.set(chunk.subarray(start, end), length);
          length += end - start;
          atLineStart = newline !== -1;
          start = end + 1;
        }

        if (length) {
          await writer.writeBytes(output.slice(0, length));
        }
      }

      await writer.writeBytes(Uint8Array.of(']'.charCodeAt(0)));
    } finally {
      reader.close();
      writer?.close();
    }
  }

  private createTemporaryFile(fileName: string, content: string, extension: FileExtension): string {
    const file = new File(this._cacheDirectory, `${fileName}.${extension}`);
    file.writeSync(content);

    return file.uri;
  }

  private deleteFile(fileUri: string): void {
    const file = new File(fileUri);

    if (file.exists) {
      file.delete();
    }
  }
}

export const fileSystemService = new FileSystemService();
