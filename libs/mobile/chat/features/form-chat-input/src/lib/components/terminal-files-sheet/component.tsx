import { BottomSheetModal } from '@gorhom/bottom-sheet';
import { Fragment, ReactElement, Ref, useImperativeHandle, useRef, useState } from 'react';
import { AppBottomSheet, View } from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import { TerminalSession } from '@open-webui-react-native/shared/data-access/api';
import { FolderView, TextFileView } from './components';

export type TerminalFilesSheetMethods = {
  present: (session: TerminalSession) => void;
};

export interface TerminalFilesSheetProps {
  ref?: Ref<TerminalFilesSheetMethods>;
  onDismiss?: () => void;
}

export function TerminalFilesSheet({ ref, onDismiss }: TerminalFilesSheetProps): ReactElement {
  const sheetRef = useRef<BottomSheetModal>(null);
  const textFileSheetRef = useRef<BottomSheetModal>(null);
  // NOTE: Taken when the sheet opens, so the files keep one Terminal session while the chat's Terminal or id changes.
  const [session, setSession] = useState<TerminalSession>();
  const [textFilePath, setTextFilePath] = useState<string>();
  // NOTE: Not derived from the path: `onDismiss` of one file can come after the next one is tapped, and clearing the
  // path there leaves its sheet empty.
  const [isTextFileOpen, setIsTextFileOpen] = useState(false);

  useImperativeHandle(
    ref,
    () => ({
      present: (newSession: TerminalSession): void => {
        setSession(newSession);
        sheetRef.current?.present();
      },
    }),
    [],
  );

  const openTextFile = (path: string): void => {
    setTextFilePath(path);
    setIsTextFileOpen(true);
    textFileSheetRef.current?.present();
  };

  return (
    <Fragment>
      <AppBottomSheet
        ref={sheetRef}
        isModal
        isScrollable
        snapPoints={['100%']}
        stackBehavior='push'
        // NOTE: Android's back button must not close the list while a text file is still opening over it.
        isDismissible={!isTextFileOpen}
        onDismiss={onDismiss}
        content={
          !!session && (
            <View className='flex-1' aria-hidden={isTextFileOpen}>
              <FolderView
                session={session}
                onOpenTextFile={openTextFile}
                onClose={() => sheetRef.current?.close()} />
            </View>
          )
        }
      />
      {/* NOTE: 'push', since 'switch' dismisses the list below, not minimises it. The text sheet ignores drags, so they
          scroll and select the text. */}
      <AppBottomSheet
        ref={textFileSheetRef}
        isModal
        isScrollable
        snapPoints={['100%']}
        stackBehavior='push'
        enableContentPanningGesture={false}
        onDismiss={() => setIsTextFileOpen(false)}
        content={
          !!session &&
          !!textFilePath && (
            <TextFileView
              session={session}
              path={textFilePath}
              onGoBack={() => textFileSheetRef.current?.close()} />
          )
        }
      />
    </Fragment>
  );
}
