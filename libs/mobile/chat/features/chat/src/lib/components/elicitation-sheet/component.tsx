import { BottomSheetModal } from '@gorhom/bottom-sheet';
import { useSelector } from '@legendapp/state/react';
import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { Fragment, ReactElement, useEffect, useRef, useState } from 'react';
import {
  AppBottomSheet,
  AppBottomSheetKeyboardAwareScrollView,
  SheetHeader,
} from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import { elicitationState$, PendingElicitation } from '@open-webui-react-native/shared/data-access/api';
import { elicitationContentByMode } from './config';

// NOTE: Room kept under a focused field, so the answer buttons below it stay above the keyboard.
const ANSWER_BUTTONS_OFFSET = 88;

interface ElicitationSheetProps {
  chatId: string;
}

// NOTE: Shows the first question of this chat in a sheet over the chat, so the form never sits inside the message
// list, where the list moves with the keyboard. The sheet cannot be swiped or tapped away: a question is answered
// with its buttons, or the backend closes it.
export function ElicitationSheet({ chatId }: ElicitationSheetProps): ReactElement {
  const translate = useTranslation('CHAT.ELICITATION_SHEET');
  const elicitation = useSelector(() => elicitationState$.pending.get().find((item) => item.chatId === chatId));
  const sheetRef = useRef<BottomSheetModal>(null);
  const [shownElicitation, setShownElicitation] = useState<PendingElicitation | undefined>(undefined);
  // NOTE: A present() before @gorhom/bottom-sheet has finished closing and re-rendered leaves a sheet that a later
  // dismiss() no longer closes, so a question that arrives during the close waits for it.
  const [isDismissing, setIsDismissing] = useState(false);
  const interactionId = elicitation?.interactionId;

  useEffect(() => {
    if (isDismissing) {
      return;
    }

    if (elicitation) {
      setShownElicitation(elicitation);
      sheetRef.current?.present();
    } else if (shownElicitation) {
      // NOTE: Dismissing a sheet that was never presented leaves @gorhom/bottom-sheet in a dismissing state,
      // and every later present() is then ignored, so only a shown question closes the sheet.
      setIsDismissing(true);
      sheetRef.current?.dismiss();
    }
    // NOTE: A new question opens the sheet, and so does an unanswered one whose sheet another sheet has closed; the
    // same question re-rendered with new data must not reopen it.
  }, [interactionId, isDismissing, !shownElicitation]);

  const handleDismiss = (): void => {
    setShownElicitation(undefined);
    setIsDismissing(false);
  };

  // NOTE: The last question stays while the sheet slides away after it is answered, so the content does not vanish mid-animation.
  const Content = shownElicitation ? elicitationContentByMode[shownElicitation.mode] : undefined;

  return (
    <AppBottomSheet
      ref={sheetRef}
      isModal={true}
      isScrollable={true}
      snapPoints={['90%']}
      isDismissible={false}
      stackBehavior='push'
      // NOTE: The sheet itself never follows a drag, so the title stays put; only the form below it scrolls.
      enableOverDrag={false}
      enableHandlePanningGesture={false}
      enableContentPanningGesture={false}
      onDismiss={handleDismiss}
      content={
        shownElicitation &&
        Content && (
          <Fragment>
            <SheetHeader title={translate('TEXT_TITLE')} />
            <AppBottomSheetKeyboardAwareScrollView
              bottomOffset={ANSWER_BUTTONS_OFFSET}
              contentContainerClassName='pb-safe android:pb-24'>
              <Content key={shownElicitation.interactionId} elicitation={shownElicitation} />
            </AppBottomSheetKeyboardAwareScrollView>
          </Fragment>
        )
      }
    />
  );
}
