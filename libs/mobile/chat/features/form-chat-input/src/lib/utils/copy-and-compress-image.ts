import { File, Paths } from 'expo-file-system';
import { copyAsync } from 'expo-file-system/legacy';
import { fileSystemService } from '@open-webui-react-native/mobile/shared/data-access/file-system-service';
import { compressImage } from '@open-webui-react-native/mobile/shared/utils/compressor';
import { PickedImageData } from '@open-webui-react-native/shared/data-access/common';

// NOTE: Pasted and shared media arrives as original files (PNG screenshots, HEIC photos), so static images are
// re-encoded the way the gallery picker does it: JPEG at quality 0.2, full resolution. The large
// bounds switch off react-native-compressor's default 1280px downscale.
const ORIGINAL_IMAGE_COMPRESSION = {
  compressionMethod: 'auto',
  output: 'jpg',
  quality: 0.2,
  maxWidth: 100_000,
  maxHeight: 100_000,
} as const;

export const copyAndCompressImage = async (uri: string): Promise<PickedImageData> => {
  const original = new File(uri);
  // NOTE: A shared original is deleted once the share is cleared, while the thumbnail still reads the
  // file, so everything below works on a copy. The copy keeps the extension: the MIME type is read
  // from it, and the compressor returns its input when re-encoding would make the file larger.
  const copyUri = new File(Paths.cache, `original-image-${Date.now()}${original.extension}`).uri;
  await copyAsync({ from: uri, to: copyUri });

  // NOTE: GIFs (including keyboard stickers) are not re-encoded, so they keep their animation.
  const preparedUri =
    original.type === 'image/gif' ? copyUri : await compressImage(copyUri, ORIGINAL_IMAGE_COMPRESSION);

  // NOTE: The OS reports an empty type for an unreadable file.
  return {
    uri: preparedUri,
    mimeType: new File(preparedUri).type || undefined,
    base64: await fileSystemService.convertToBase64(preparedUri),
  };
};
