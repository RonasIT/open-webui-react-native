import { act, render } from '@testing-library/react-native';
import { GestureResponderEvent } from 'react-native';
import {
  imagePickerService,
  ImagePickerSource,
} from '@open-webui-react-native/mobile/shared/data-access/image-picker-service';
import { ActionsBottomSheet } from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import { AttachmentsMenuSheet } from './component';

jest.mock('@legendapp/state/react', () => ({ useSelector: () => false }));
jest.mock('@ronas-it/react-native-common-modules/i18n', () => ({ useTranslation: () => (key: string) => key }));
jest.mock('@open-webui-react-native/mobile/chat/features/attach-knowledge-sheet', () => ({
  AttachKnowledgeSheet: jest.fn(() => null),
}));
jest.mock('@open-webui-react-native/mobile/shared/data-access/file-system-service', () => ({ fileSystemService: {} }));
jest.mock('@open-webui-react-native/mobile/shared/data-access/image-picker-service', () => ({
  imagePickerService: { getImage: jest.fn() },
  ImagePickerSource: { CAMERA: 'camera', GALLERY: 'gallery' },
}));
jest.mock('@open-webui-react-native/mobile/shared/ui/ui-kit', () => ({
  ActionsBottomSheet: jest.fn(() => null),
  IconButton: jest.fn(() => null),
}));
jest.mock('@open-webui-react-native/shared/data-access/api', () => ({
  filesApi: { useUploadFile: () => ({ mutate: jest.fn(), isPending: false, isSuccess: false }) },
  isFeaturePermitted: () => true,
}));
jest.mock('@open-webui-react-native/shared/data-access/app-state', () => ({ appState$: { isOfflineMode: false } }));
jest.mock('@open-webui-react-native/shared/data-access/common', () => ({ FileType: {}, AttachmentStatus: {} }));
jest.mock('@open-webui-react-native/shared/features/network', () => ({
  withOfflineGuard: (handler: unknown) => handler,
}));
jest.mock('@open-webui-react-native/shared/utils/files', () => ({ getDocumentFormData: jest.fn() }));
jest.mock('@open-webui-react-native/shared/utils/toast-service', () => ({ ToastService: { showError: jest.fn() } }));
jest.mock('../attach-webpage-sheet', () => ({ AttachWebpageSheet: jest.fn(() => null) }));
jest.mock('../reference-chats-sheet', () => ({ ReferenceChatsSheet: jest.fn(() => null) }));

describe('chat gallery attachments', () => {
  const pick = jest.mocked(imagePickerService.getImage);

  beforeEach(() => jest.clearAllMocks());

  async function chooseGallery(onImageUploaded: jest.Mock): Promise<void> {
    render(
      <AttachmentsMenuSheet
        onItemAttached={jest.fn()}
        onImageUploaded={onImageUploaded}
        isKnowledgeCollectionAttached={() => false}
        isKnowledgeFileAttached={() => false}
        attachedChatIds={[]}
      />,
    );
    const calls = jest.mocked(ActionsBottomSheet).mock.calls;
    const actions = calls[calls.length - 1][0].actions;
    const gallery = actions.find((action) => action.title === 'TEXT_CHOOSE_FROM_GALLERY');

    await act(async () => {
      await gallery?.onPress?.({} as GestureResponderEvent);
    });
  }

  it('attaches every selected photo in order instead of dropping all but the first', async () => {
    pick.mockResolvedValue({
      canceled: false,
      assets: [
        { uri: 'file:///one.jpg', width: 10, height: 10, base64: 'one', mimeType: 'image/jpeg' },
        { uri: 'file:///two.jpg', width: 10, height: 10, base64: 'two', mimeType: 'image/jpeg' },
      ],
    });
    const attach = jest.fn();

    await chooseGallery(attach);

    expect(pick).toHaveBeenCalledWith(ImagePickerSource.GALLERY, true);
    expect(attach.mock.calls.map(([image]) => image.uri)).toEqual(['file:///one.jpg', 'file:///two.jpg']);
  });

  it('does not attach anything when the picker is cancelled', async () => {
    pick.mockResolvedValue({ canceled: true, assets: null });
    const attach = jest.fn();

    await chooseGallery(attach);

    expect(attach).not.toHaveBeenCalled();
  });

  it('does not lose valid photos when another selected asset has no base64', async () => {
    pick.mockResolvedValue({
      canceled: false,
      assets: [
        { uri: 'file:///missing.jpg', width: 10, height: 10 },
        { uri: 'file:///valid.jpg', width: 10, height: 10, base64: 'valid' },
      ],
    });
    const attach = jest.fn();

    await chooseGallery(attach);

    expect(attach).toHaveBeenCalledTimes(1);
    expect(attach.mock.calls[0][0].uri).toBe('file:///valid.jpg');
  });
});
