import * as ImagePicker from 'expo-image-picker';
import { ImagePickerSource } from './enums';
import { imagePickerService } from './service';

jest.mock('expo-image-picker', () => ({
  PermissionStatus: { GRANTED: 'granted', DENIED: 'denied' },
  requestMediaLibraryPermissionsAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
  requestCameraPermissionsAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
}));
jest.mock('@ronas-it/react-native-common-modules/i18n', () => ({ i18n: { t: (key: string) => key } }));
jest.mock('@open-webui-react-native/shared/utils/toast-service', () => ({
  ToastService: { showError: jest.fn() },
}));

const galleryPermission = jest.mocked(ImagePicker.requestMediaLibraryPermissionsAsync);
const gallery = jest.mocked(ImagePicker.launchImageLibraryAsync);
const cameraPermission = jest.mocked(ImagePicker.requestCameraPermissionsAsync);
const camera = jest.mocked(ImagePicker.launchCameraAsync);
const granted: ImagePicker.PermissionResponse = {
  status: ImagePicker.PermissionStatus.GRANTED,
  granted: true,
  canAskAgain: true,
  expires: 'never',
};

describe('ImagePickerService gallery selection', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    galleryPermission.mockResolvedValue(granted);
    cameraPermission.mockResolvedValue(granted);
    gallery.mockResolvedValue({ canceled: true, assets: null });
    camera.mockResolvedValue({ canceled: true, assets: null });
  });

  it('lets a chat request multiple photos and returns all selected assets in order', async () => {
    const result: ImagePicker.ImagePickerSuccessResult = {
      canceled: false,
      assets: [
        { uri: 'file:///first.jpg', width: 10, height: 10, base64: 'first' },
        { uri: 'file:///second.jpg', width: 10, height: 10, base64: 'second' },
      ],
    };
    gallery.mockResolvedValue(result);

    await expect(imagePickerService.getImage(ImagePickerSource.GALLERY, true)).resolves.toEqual(result);
    expect(gallery).toHaveBeenCalledWith(expect.objectContaining({ allowsMultipleSelection: true, base64: true }));
    expect(camera).not.toHaveBeenCalled();
  });

  it('keeps existing callers such as profile avatars on single selection', async () => {
    await imagePickerService.getImage(ImagePickerSource.GALLERY);

    expect(gallery).toHaveBeenCalledWith(expect.objectContaining({ allowsMultipleSelection: false }));
  });

  it('does not enable multiple selection for the camera', async () => {
    await imagePickerService.getImage(ImagePickerSource.CAMERA, true);

    expect(camera).toHaveBeenCalledTimes(1);
    expect(camera.mock.calls[0][0]).not.toHaveProperty('allowsMultipleSelection');
    expect(gallery).not.toHaveBeenCalled();
  });

  it('preserves gallery cancellation without manufacturing attachments', async () => {
    await expect(imagePickerService.getImage(ImagePickerSource.GALLERY, true)).resolves.toEqual({
      canceled: true,
      assets: null,
    });
  });

  it('does not open the gallery when permission is denied', async () => {
    galleryPermission.mockResolvedValue({
      ...granted,
      status: ImagePicker.PermissionStatus.DENIED,
      granted: false,
      canAskAgain: false,
    });

    await expect(imagePickerService.getImage(ImagePickerSource.GALLERY, true)).resolves.toBeNull();
    expect(gallery).not.toHaveBeenCalled();
  });
});
