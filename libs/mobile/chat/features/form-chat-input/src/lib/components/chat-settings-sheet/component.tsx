import { BottomSheetModal } from '@gorhom/bottom-sheet';
import { useSelector } from '@legendapp/state/react';
import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { Fragment, ReactElement, useRef } from 'react';
import {
  ModelControlsSheet,
  ModelControlsSheetMethods,
} from '@open-webui-react-native/mobile/chat/features/model-controls-sheet';
import { cn } from '@open-webui-react-native/mobile/shared/ui/styles';
import {
  ActionSheetItem,
  AppBottomSheet,
  AppSwitch,
  AppText,
  Icon,
  View,
} from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import {
  AIModel,
  ChatResponse,
  isModelControlsAvailable,
  Terminal,
  Tool,
  ToolApprovalMode,
  toolApprovalState$,
} from '@open-webui-react-native/shared/data-access/api';
import { useChatSystemPrompt, useTerminalLabels } from '../../hooks';
import { SelectOptionIcon } from '../select-option-icon';
import { SystemPromptSheet, SystemPromptSheetMethods } from '../system-prompt-sheet';
import { TerminalFilesSheet, TerminalFilesSheetMethods } from '../terminal-files-sheet';
import { TerminalSheet, TerminalSheetMethods } from '../terminal-sheet';
import { ToolsSheet, ToolsSheetMethods } from '../tools-sheet';

export interface ChatSettingsSheetProps {
  tools: Array<Tool>;
  selectedToolIds: Array<string>;
  onApplyToolIds: (toolIds: Array<string>) => void;
  terminals: Array<Terminal>;
  selectedTerminal?: Terminal;
  onSelectTerminal: (id?: string) => void;
  isTerminalLocked?: boolean;
  chat?: ChatResponse;
  model?: AIModel;
  disabled?: boolean;
  isToolPermissionsEnabled?: boolean;
}

export function ChatSettingsSheet({
  tools,
  selectedToolIds,
  onApplyToolIds,
  terminals,
  selectedTerminal,
  onSelectTerminal,
  isTerminalLocked,
  chat,
  model,
  disabled,
  isToolPermissionsEnabled,
}: ChatSettingsSheetProps): ReactElement {
  const translate = useTranslation('CHAT.FORM_CHAT_INPUT.CHAT_SETTINGS_SHEET');
  const terminalLabels = useTerminalLabels();
  const modalRef = useRef<BottomSheetModal>(null);
  const systemPromptSheetRef = useRef<SystemPromptSheetMethods>(null);
  const modelControlsSheetRef = useRef<ModelControlsSheetMethods>(null);
  const toolsSheetRef = useRef<ToolsSheetMethods>(null);
  const terminalSheetRef = useRef<TerminalSheetMethods>(null);
  const terminalFilesSheetRef = useRef<TerminalFilesSheetMethods>(null);

  const isModelControlsRowVisible = isModelControlsAvailable(model);

  const { systemPrompt, saveSystemPrompt, isSavedOnServer } = useChatSystemPrompt({ chat });
  const hasSystemPrompt = !!systemPrompt;

  const approvalMode = useSelector(toolApprovalState$.mode);
  const isFullAccess = approvalMode === ToolApprovalMode.FULL;

  const closeMenu = (): void => modalRef.current?.close();

  const handleSystemPromptRowPress = (): void => {
    systemPromptSheetRef.current?.present(systemPrompt);
  };

  const handleModelControlsRowPress = (): void => {
    closeMenu();
    modelControlsSheetRef.current?.present();
  };

  const handleToolsRowPress = (): void => {
    closeMenu();
    toolsSheetRef.current?.present();
  };

  const handleTerminalRowPress = (): void => {
    closeMenu();
    terminalSheetRef.current?.present();
  };

  const handleTerminalFilesRowPress = (terminalId: string): void => {
    closeMenu();
    terminalFilesSheetRef.current?.present({ terminalId, chatId: chat?.id });
  };

  const handleFullAccessChange = (value: boolean): void => {
    toolApprovalState$.mode.set(value ? ToolApprovalMode.FULL : ToolApprovalMode.ASK);
  };

  const renderTrigger = ({ onPress }: { onPress: () => void }): ReactElement => (
    <SelectOptionIcon
      iconName='moreDotsInCircle'
      onPress={onPress}
      isSelected={selectedToolIds.length > 0 || hasSystemPrompt || (!!isToolPermissionsEnabled && !isFullAccess)}
      disabled={disabled}
    />
  );

  return (
    <Fragment>
      <AppBottomSheet
        isModal
        ref={modalRef}
        renderTrigger={renderTrigger}
        enablePanDownToClose={false}
        withoutBackground
        content={
          <View>
            <View className='rounded-2xl overflow-hidden'>
              <ActionSheetItem
                title={translate('TEXT_SYSTEM_PROMPT')}
                value={hasSystemPrompt ? systemPrompt : translate('TEXT_SYSTEM_PROMPT_PLACEHOLDER')}
                iconName='console'
                hasSubActions
                onPress={handleSystemPromptRowPress}
              />
              {isModelControlsRowVisible && (
                <ActionSheetItem
                  title={translate('TEXT_MODEL_CONTROLS')}
                  iconName='knobs'
                  hasSubActions
                  onPress={handleModelControlsRowPress}
                />
              )}
              <ActionSheetItem
                title={translate('TEXT_TOOLS')}
                iconName='tools'
                hasSubActions
                onPress={handleToolsRowPress}
              />
              {isToolPermissionsEnabled && (
                <View className='bg-background-primary px-24 py-20 gap-12 flex-row items-center justify-between'>
                  <View className='flex-row items-center gap-12'>
                    <View className='h-24 w-24'>
                      <Icon name='shieldTick' />
                    </View>
                    <AppText className='text-md-sm sm:text-md'>{translate('TEXT_FULL_ACCESS_FOR_TOOLS')}</AppText>
                  </View>
                  <AppSwitch value={isFullAccess} onValueChange={handleFullAccessChange} />
                </View>
              )}
              {terminals.length > 0 && (
                <Fragment>
                  <View className='bg-background-primary px-24 pt-20 pb-8 gap-4 flex-row items-center border-t border-background-tertiary'>
                    <AppText className='shrink-0 text-sm-sm sm:text-sm text-text-secondary'>
                      {terminalLabels.currentLabel}
                    </AppText>
                    <AppText
                      numberOfLines={1}
                      className={cn(
                        'flex-1 text-right text-sm-sm sm:text-sm',
                        !selectedTerminal && 'text-text-secondary',
                      )}>
                      {selectedTerminal?.name ?? translate('TEXT_TERMINAL_NOT_SET')}
                    </AppText>
                  </View>
                  <ActionSheetItem
                    title={selectedTerminal ? terminalLabels.changeLabel : terminalLabels.sheetTitle}
                    iconName='monitorChange'
                    disabled={isTerminalLocked}
                    onPress={handleTerminalRowPress}
                  />
                  {selectedTerminal && (
                    <ActionSheetItem
                      title={translate('TEXT_FILES')}
                      iconName='folder'
                      onPress={() => handleTerminalFilesRowPress(selectedTerminal.id)}
                    />
                  )}
                </Fragment>
              )}
            </View>
            <ActionSheetItem
              isCentered
              title={translate('BUTTON_CLOSE')}
              onPress={closeMenu}
              className='mt-16 rounded-2xl'
            />
          </View>
        }
      />
      <SystemPromptSheet
        ref={systemPromptSheetRef}
        onSave={saveSystemPrompt}
        isSavedOnServer={isSavedOnServer}
        onClose={() => modalRef.current?.present()}
      />
      <ModelControlsSheet
        ref={modelControlsSheetRef}
        model={model}
        onClose={() => modalRef.current?.present()} />
      <ToolsSheet
        ref={toolsSheetRef}
        tools={tools}
        selectedToolIds={selectedToolIds}
        onApplyToolIds={onApplyToolIds}
        onDismiss={() => modalRef.current?.present()}
      />
      <TerminalSheet
        ref={terminalSheetRef}
        terminals={terminals}
        selectedTerminalId={selectedTerminal?.id}
        onSelectTerminal={onSelectTerminal}
        onDismiss={() => modalRef.current?.present()}
      />
      <TerminalFilesSheet ref={terminalFilesSheetRef} onDismiss={() => modalRef.current?.present()} />
    </Fragment>
  );
}
