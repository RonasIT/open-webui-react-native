import { BottomSheetModal } from '@gorhom/bottom-sheet';
import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { Fragment, ReactElement, useRef } from 'react';
import {
  ActionsBottomSheet,
  ActionSheetItemProps,
  AppPressable,
  AppText,
} from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import { CustomHeader } from '@open-webui-react-native/shared/data-access/auth';

interface CustomHeaderRowProps {
  header: CustomHeader;
  onEditPress: (header: CustomHeader) => void;
  onDeletePress: (header: CustomHeader) => void;
}

export function CustomHeaderRow({ header, onEditPress, onDeletePress }: CustomHeaderRowProps): ReactElement {
  const translate = useTranslation('AUTH.CUSTOM_HEADERS.CUSTOM_HEADER_ROW');

  const actionsSheetRef = useRef<BottomSheetModal>(null);

  const handleLongPress = (): void => actionsSheetRef.current?.present();

  const handleActionPress = (action: (header: CustomHeader) => void) => (): void => {
    actionsSheetRef.current?.close();
    action(header);
  };

  const actions: Array<ActionSheetItemProps> = [
    { title: translate('BUTTON_EDIT'), iconName: 'editPencil', onPress: handleActionPress(onEditPress) },
    { title: translate('BUTTON_DELETE'), iconName: 'trashCan', onPress: handleActionPress(onDeletePress), isDanger: true },
  ];

  return (
    <Fragment>
      <AppPressable className='py-16' onLongPress={handleLongPress}>
        <AppText className='text-md-sm sm:text-md'>{header.name}</AppText>
      </AppPressable>
      <ActionsBottomSheet actions={actions} ref={actionsSheetRef} />
    </Fragment>
  );
}
