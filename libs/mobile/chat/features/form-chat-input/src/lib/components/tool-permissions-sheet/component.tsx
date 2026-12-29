import { BottomSheetModal } from '@gorhom/bottom-sheet';
import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { ReactElement, Ref, useImperativeHandle, useRef } from 'react';
import {
  AppBottomSheet,
  AppPressable,
  AppText,
  Icon,
  SheetHeader,
  View,
} from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import { ToolApprovalMode } from '@open-webui-react-native/shared/data-access/api';
import { useToolApprovalModeLabels } from '../../hooks';

export type ToolPermissionsSheetMethods = {
  present: () => void;
};

export interface ToolPermissionsSheetProps {
  ref?: Ref<ToolPermissionsSheetMethods>;
  selectedMode: ToolApprovalMode;
  isAutoEnabled: boolean;
  onSelectMode: (mode: ToolApprovalMode) => void;
  onDismiss?: () => void;
}

export function ToolPermissionsSheet({
  ref,
  selectedMode,
  isAutoEnabled,
  onSelectMode,
  onDismiss,
}: ToolPermissionsSheetProps): ReactElement {
  const translate = useTranslation('CHAT.FORM_CHAT_INPUT.TOOL_PERMISSIONS_SHEET');
  const labels = useToolApprovalModeLabels();
  const sheetRef = useRef<BottomSheetModal>(null);

  const modes = [ToolApprovalMode.ASK, ...(isAutoEnabled ? [ToolApprovalMode.AUTO] : []), ToolApprovalMode.FULL];

  const closeSheet = (): void => {
    sheetRef.current?.close();
  };

  useImperativeHandle(ref, () => ({ present: (): void => sheetRef.current?.present() }), []);

  const handleModePress = (mode: ToolApprovalMode): void => {
    onSelectMode(mode);
    closeSheet();
  };

  return (
    <AppBottomSheet
      isModal
      ref={sheetRef}
      onDismiss={onDismiss}
      content={
        <View className='gap-8'>
          <SheetHeader title={translate('TEXT_TITLE')} onGoBack={closeSheet} />
          {modes.map((mode) => (
            <AppPressable
              key={mode}
              accessibilityRole='radio'
              accessibilityState={{ checked: mode === selectedMode }}
              onPress={() => handleModePress(mode)}
              className='py-12 gap-16 flex-row items-center'>
              <View className='flex-1 gap-4'>
                <AppText className='text-md-sm sm:text-md'>{labels[mode].title}</AppText>
                <AppText className='text-sm-sm sm:text-sm text-text-secondary'>{labels[mode].description}</AppText>
              </View>
              {mode === selectedMode && <Icon name='checked' />}
            </AppPressable>
          ))}
        </View>
      }
    />
  );
}
