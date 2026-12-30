import { useBottomSheetInternal } from '@gorhom/bottom-sheet';
import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { ListRenderItem } from '@shopify/flash-list';
import { ReactElement, useState } from 'react';
import { ImagePreviewModal } from '@open-webui-react-native/mobile/shared/features/image-preview-modal';
import { ltrTextStyle } from '@open-webui-react-native/mobile/shared/ui/styles';
import {
  AppBottomSheetFlashList,
  AppSpinner,
  AppText,
  ListEmptyComponent,
  SheetHeader,
  View,
} from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import {
  getTerminalFileUrl,
  TerminalFile,
  terminalsApi,
  TerminalSession,
} from '@open-webui-react-native/shared/data-access/api';
import { FileType } from '@open-webui-react-native/shared/data-access/common';
import { ToastService } from '@open-webui-react-native/shared/utils/toast-service';
import { TerminalFileKind } from '../../enums';
import {
  clampToTerminalRoot,
  downloadAndShareTerminalFile,
  getParentTerminalPath,
  getSortedVisibleTerminalFiles,
  getTerminalFileKind,
  getTerminalPathName,
  joinTerminalPath,
} from '../../utils';
import { FileRow } from '../file-row';

interface FolderViewProps {
  session: TerminalSession;
  onOpenTextFile: (path: string) => void;
  onClose: () => void;
}

export function FolderView({ session, onOpenTextFile, onClose }: FolderViewProps): ReactElement {
  const translate = useTranslation('CHAT.FORM_CHAT_INPUT.TERMINAL_FILES_SHEET.FOLDER_VIEW');
  const { animatedIndex, animatedAnimationState } = useBottomSheetInternal();

  const [directory, setDirectory] = useState<string>();
  const [imageUrl, setImageUrl] = useState<string>();
  const [sharingPath, setSharingPath] = useState<string>();

  const { data: cwd, isLoading: isCwdLoading } = terminalsApi.useGetTerminalCwd(session, { enabled: !directory });
  const rootDirectory = cwd?.root?.path || '/';
  const currentDirectory = directory ?? (cwd && clampToTerminalRoot(cwd.cwd || cwd.home || '/', rootDirectory));

  const {
    data: files,
    isLoading: isFilesLoading,
    isError: isFilesError,
  } = terminalsApi.useGetTerminalFiles(session, currentDirectory ?? '', { enabled: !!currentDirectory });

  // NOTE: After a failed refetch the query still holds the old files, though access to the Terminal may be gone.
  const loadedFiles = isFilesError ? undefined : files;
  const visibleFiles = getSortedVisibleTerminalFiles(loadedFiles ?? []);
  const parentDirectory = currentDirectory && getParentTerminalPath(currentDirectory, rootDirectory);

  // NOTE: The index leaves 0 as soon as the sheet starts closing, unlike `onDismiss`.
  const isSheetShown = (): boolean => animatedIndex.get() === 0;

  // NOTE: A text sheet opened while the list closes gets stuck under the actions menu, which comes back after the list.
  const isSheetClosing = (): boolean => (animatedAnimationState.get().nextIndex ?? animatedIndex.get()) === -1;

  const shareFile = async (path: string, name: string): Promise<void> => {
    setSharingPath(path);

    try {
      await downloadAndShareTerminalFile(getTerminalFileUrl(session, path), name, isSheetShown);
    } catch {
      if (isSheetShown()) {
        ToastService.showError(translate('TEXT_SHARE_ERROR'));
      }
    } finally {
      setSharingPath(undefined);
    }
  };

  const handleFilePress = (file: TerminalFile, path: string): void => {
    if (isSheetClosing()) {
      return;
    }

    if (file.isDirectory) {
      return setDirectory(path);
    }

    const kind = getTerminalFileKind(file);

    if (kind === TerminalFileKind.IMAGE) {
      return setImageUrl(getTerminalFileUrl(session, path, file.modified));
    }

    if (kind === TerminalFileKind.TEXT) {
      return onOpenTextFile(path);
    }

    void shareFile(path, file.name);
  };

  const renderItem: ListRenderItem<TerminalFile> = ({ item }) => {
    const path = joinTerminalPath(currentDirectory ?? '', item.name);

    return (
      <FileRow
        name={item.name}
        iconName={item.isDirectory ? 'folder' : 'file'}
        isLoading={sharingPath === path}
        isDisabled={!!sharingPath}
        onPress={() => handleFilePress(item, path)}
      />
    );
  };

  const renderEmptyState = (): ReactElement => {
    if (isCwdLoading || isFilesLoading) {
      return <AppSpinner className='mt-16' />;
    }

    // NOTE: Offline a request waits with neither files nor an error, and such a folder must not be called empty.
    const description = loadedFiles ? translate('TEXT_EMPTY_FOLDER') : translate('TEXT_LOAD_ERROR');

    return <ListEmptyComponent containerClassName='mt-16' description={description} />;
  };

  return (
    <View className='flex-1 bg-background-primary'>
      <SheetHeader title={currentDirectory ? getTerminalPathName(currentDirectory) : ''} onGoBack={onClose} />
      {!!currentDirectory && (
        <AppText
          numberOfLines={1}
          ellipsizeMode='head'
          style={ltrTextStyle}
          className='pb-8 text-sm-sm sm:text-sm text-text-secondary'>
          {currentDirectory}
        </AppText>
      )}
      <AppBottomSheetFlashList
        // NOTE: A folder opens at the top; without the key it can keep the scroll offset of the previous one.
        key={currentDirectory}
        data={visibleFiles}
        renderItem={renderItem}
        keyExtractor={(file) => file.name}
        extraData={sharingPath}
        ListHeaderComponent={
          parentDirectory ? (
            <FileRow
              name='..'
              iconName='chevronLeft'
              isDisabled={!!sharingPath}
              onPress={() => setDirectory(parentDirectory)}
            />
          ) : null
        }
        ListEmptyComponent={renderEmptyState()}
        // NOTE: A reconnect reloads the open folder; holding the position would hide '..' when a new first row comes.
        maintainVisibleContentPosition={{ disabled: true }}
        className='flex-1'
      />
      {!!imageUrl && (
        <ImagePreviewModal
          visible
          images={[{ url: imageUrl, type: FileType.IMAGE, index: 0 }]}
          onClosePress={() => setImageUrl(undefined)}
          onRequestClose={() => setImageUrl(undefined)}
        />
      )}
    </View>
  );
}
