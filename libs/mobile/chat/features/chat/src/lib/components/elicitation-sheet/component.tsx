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
import { elicitationCardByMode } from '../ai-message/components/elicitation-card/config';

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
  const interactionId = elicitation?.interactionId;

  useEffect(() => {
    if (elicitation) {
      setShownElicitation(elicitation);
      sheetRef.current?.present();
    } else if (shownElicitation) {
      // NOTE: Dismissing a sheet that was never presented leaves @gorhom/bottom-sheet in a dismissing state,
      // and every later present() is then ignored, so only a shown question closes the sheet.
      sheetRef.current?.dismiss();
    }
    // NOTE: Only a new question opens the sheet; the same question re-rendered with new data must not reopen it.
  }, [interactionId]);

  // NOTE: The last question stays while the sheet slides away after it is answered, so the content does not vanish mid-animation.
  const Card = shownElicitation ? elicitationCardByMode[shownElicitation.mode] : undefined;

  return (
    <AppBottomSheet
      ref={sheetRef}
      isModal={true}
      isScrollable={true}
      snapPoints={['90%']}
      isDismissible={false}
      // NOTE: The sheet itself never follows a drag, so the title stays put; only the form below it scrolls.
      enableOverDrag={false}
      enableHandlePanningGesture={false}
      enableContentPanningGesture={false}
      content={
        shownElicitation &&
        Card && (
          <Fragment>
            <SheetHeader title={translate('TEXT_TITLE')} />
            <AppBottomSheetKeyboardAwareScrollView
              bottomOffset={ANSWER_BUTTONS_OFFSET}
              contentContainerClassName='pb-safe android:pb-24'>
              <Card key={shownElicitation.interactionId} elicitation={shownElicitation} />
            </AppBottomSheetKeyboardAwareScrollView>
          </Fragment>
        )
      }
    />
  );
}
