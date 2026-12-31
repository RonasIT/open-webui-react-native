import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { ReactElement } from 'react';
import { Platform, TextInput } from 'react-native';
import { ltrTextStyle } from '@open-webui-react-native/mobile/shared/ui/styles';
import {
  AppFlashList,
  AppSpinner,
  AppText,
  IconButton,
  ListEmptyComponent,
  SheetHeader,
  View,
} from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import { terminalsApi, TerminalSession } from '@open-webui-react-native/shared/data-access/api';
import { terminalFilesSheetConfig } from '../../config';
import { getTerminalPathName, getTextBlocks } from '../../utils';

const { maxTextInputLineLength } = terminalFilesSheetConfig;

interface TextFileViewProps {
  session: TerminalSession;
  path: string;
  onGoBack: () => void;
}

export function TextFileView({ session, path, onGoBack }: TextFileViewProps): ReactElement {
  const translate = useTranslation('CHAT.FORM_CHAT_INPUT.TERMINAL_FILES_SHEET.TEXT_FILE_VIEW');
  const { data: content, isLoading, isError } = terminalsApi.useGetTerminalFileContent(session, path);

  const renderTextBlock = ({ item }: { item: string }): ReactElement => (
    <AppText
      selectable
      style={ltrTextStyle}
      // NOTE: NativeWind's font-mono asks Android for a "mono" family it lacks, so Android needs its system "monospace".
      className='text-sm-sm sm:text-sm font-mono android:font-[monospace]'>
      {item}
    </AppText>
  );

  const renderContent = (): ReactElement => {
    if (isLoading) {
      return <AppSpinner className='mt-16' />;
    }

    if (isError) {
      return <ListEmptyComponent containerClassName='mt-16' description={translate('TEXT_LOAD_ERROR')} />;
    }

    // NOTE: A selectable Text on iOS copies only the whole text; a read-only TextInput selects a part of it, but shows
    // nothing when a line is too long, as in a minified file.
    if (Platform.OS === 'ios' && !content?.split('\n').some(({ length }) => length > maxTextInputLineLength)) {
      return (
        <TextInput
          value={content}
          editable={false}
          multiline
          style={ltrTextStyle}
          className='flex-1 pb-safe-offset-16 text-sm-sm sm:text-sm text-text-primary text-left font-mono'
        />
      );
    }

    // NOTE: Android draws a Text in full, off-screen lines too, so a 1 MB one freezes the app: only blocks near the
    // screen are mounted. A selection stays within its block.
    return (
      <AppFlashList
        data={getTextBlocks(content ?? '')}
        renderItem={renderTextBlock}
        // NOTE: Otherwise the list jumps to the start of a block when its text is selected.
        scrollsChildToFocus={false}
        contentContainerClassName='pb-safe-offset-16'
      />
    );
  };

  return (
    <View className='flex-1 bg-background-primary'>
      <SheetHeader
        title={getTerminalPathName(path)}
        accessoryLeft={<IconButton
          iconName='strokeLeft'
          onPress={onGoBack}
          className='p-10' />}
      />
      {renderContent()}
    </View>
  );
}
