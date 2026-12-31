import { BottomSheetModal } from '@gorhom/bottom-sheet';
import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { ReactElement, Ref, useCallback, useImperativeHandle, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller';
import { useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AnimatedView,
  AppBottomSheet,
  AppButton,
  AppSpinner,
  AppText,
  IconButton,
  SheetHeader,
  View,
} from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import { Terminal } from '@open-webui-react-native/shared/data-access/api';
import { ShellTerminal, ShellTerminalMethods } from './components/shell-terminal';

export type ShellSheetMethods = {
  present: (terminal: Terminal, chatId?: string) => void;
};

export interface ShellSheetProps {
  ref?: Ref<ShellSheetMethods>;
}

type ShellSheetSession = { terminal: Terminal; chatId?: string };

export function ShellSheet({ ref }: ShellSheetProps): ReactElement {
  const translate = useTranslation('CHAT.FORM_CHAT_INPUT.SHELL_SHEET');
  const { bottom } = useSafeAreaInsets();
  const { height: keyboardHeight } = useReanimatedKeyboardAnimation();
  const sheetRef = useRef<BottomSheetModal>(null);
  const shellTerminalRef = useRef<ShellTerminalMethods>(null);
  // NOTE: Taken when the sheet opens: a failed refetch of the list clears the chat's Terminal and would end the Shell.
  const [session, setSession] = useState<ShellSheetSession>();
  const [isFailed, setIsFailed] = useState(false);
  const [isOpened, setIsOpened] = useState(false);

  // NOTE: The sheet always ends at the bottom of the screen, so the keyboard covers exactly its own height of it.
  const contentStyle = useAnimatedStyle(() => ({ paddingBottom: Math.max(-keyboardHeight.value, bottom) }));

  useImperativeHandle(
    ref,
    () => ({
      present: (terminal: Terminal, chatId?: string): void => {
        setSession({ terminal, chatId });
        sheetRef.current?.present();
      },
    }),
    [],
  );

  const hideKeyboard = (): void => shellTerminalRef.current?.hideKeyboard();

  const handleExit = (): void => {
    // NOTE: The keyboard belongs to the terminal page, which lives until the sheet has slid away, so it would stay up.
    hideKeyboard();
    sheetRef.current?.close();
  };

  // NOTE: Memoised, since the sheet mounts the header anew whenever this function changes.
  const renderHeader = useCallback(
    () => (
      <SheetHeader
        title={<AppText numberOfLines={1}>{session?.terminal.name}</AppText>}
        accessoryLeft={
          <IconButton
            iconName='close'
            className='p-10 rounded-full bg-background-tertiary'
            onPress={() => sheetRef.current?.close()}
          />
        }
        className='px-content-offset pt-content-offset rounded-t-5xl'
        // NOTE: The only way to close the keyboard on iOS; a tap on the terminal opens it again. On the start of the
        // touch, since a swipe of the sheet takes the touch over and its end never comes.
        onTouchStart={hideKeyboard}
      />
    ),
    [session],
  );

  const renderBody = ({ terminal, chatId }: ShellSheetSession): ReactElement => {
    if (isFailed) {
      return (
        <View className='flex-1 items-center justify-center gap-12 px-24'>
          <AppText className='font-medium text-center'>{translate('TEXT_SHELL_DID_NOT_START')}</AppText>
          <AppText className='text-text-secondary text-center'>{translate('TEXT_CHECK_TERMINAL_IS_RUNNING')}</AppText>
          <AppButton
            text={translate('BUTTON_TRY_AGAIN')}
            variant='outline'
            onPress={() => setIsFailed(false)} />
        </View>
      );
    }

    // NOTE: On Android the first WebView of the app blocks the main thread, so the sheet would jump instead of sliding.
    if (Platform.OS === 'android' && !isOpened) {
      return <AppSpinner isFullScreen />;
    }

    return (
      <ShellTerminal
        ref={shellTerminalRef}
        terminalId={terminal.id}
        chatId={chatId}
        onExit={handleExit}
        onFail={() => setIsFailed(true)}
      />
    );
  };

  return (
    <AppBottomSheet
      ref={sheetRef}
      isModal
      isScrollable
      snapPoints={['100%']}
      // NOTE: By default a settings menu that is still sliding in is minimised and comes back when the Shell closes.
      stackBehavior='push'
      // NOTE: The header is the handle, so only it drags the sheet: a swipe over the terminal scrolls the output.
      handleComponent={renderHeader}
      enableContentPanningGesture={false}
      // NOTE: By default the content is one element for VoiceOver, which hides the terminal and the button inside it.
      accessible={false}
      onBackdropPress={hideKeyboard}
      onOpen={() => setIsOpened(true)}
      onDismiss={() => {
        setIsFailed(false);
        setIsOpened(false);
      }}
      content={
        !!session && (
          <AnimatedView className='flex-1 -mx-content-offset -mt-content-offset' style={contentStyle}>
            {renderBody(session)}
            {/* TODO(#173): The row of extra keys goes here, under the terminal, so that it rises with the keyboard. */}
          </AnimatedView>
        )
      }
    />
  );
}
