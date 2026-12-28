import { File, Paths } from 'expo-file-system';
import { copyAsync } from 'expo-file-system/legacy';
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

export const prepareOriginalImage = async (uri: string): Promise<PickedImageData> => {
  // NOTE: GIFs (including keyboard stickers) keep their animation, so they are copied instead of
  // re-encoded: a shared GIF's original is deleted when the share payloads clear right after attaching.
  const isGif = new File(uri).type === 'image/gif';
  const gifCopyUri = new File(Paths.cache, `original-image-${Date.now()}.gif`).uri;

  if (isGif) {
    await copyAsync({ from: uri, to: gifCopyUri });
  }

  // NOTE: The compressor may return the original file when re-encoding would make it larger, so the
  // MIME type is read from the returned file. The OS reports an empty type for an unreadable file.
  // A shared original is deleted when the payloads clear, so that unchanged file is copied first.
  let preparedUri = isGif ? gifCopyUri : await compressImage(uri, ORIGINAL_IMAGE_COMPRESSION);

  if (preparedUri === uri) {
    const copiedUri = new File(Paths.cache, `original-image-${Date.now()}.jpg`).uri;
    await copyAsync({ from: uri, to: copiedUri });
    preparedUri = copiedUri;
  }

  return { uri: preparedUri, mimeType: new File(preparedUri).type || undefined };
};
