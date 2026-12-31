import { BottomSheetModal } from '@gorhom/bottom-sheet';
import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { Fragment, ReactElement, useRef } from 'react';
import {
  ModelControlsSheet,
  ModelControlsSheetMethods,
} from '@open-webui-react-native/mobile/chat/features/model-controls-sheet';
import { cn } from '@open-webui-react-native/mobile/shared/ui/styles';
import { ActionSheetItem, AppBottomSheet, AppText, View } from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import {
  AIModel,
  ChatResponse,
  isModelControlsAvailable,
  Terminal,
  Tool,
} from '@open-webui-react-native/shared/data-access/api';
import { useChatSystemPrompt, useTerminalLabels, useToolApprovalMode, useToolApprovalModeLabels } from '../../hooks';
import { SelectOptionIcon } from '../select-option-icon';
import { SystemPromptSheet, SystemPromptSheetMethods } from '../system-prompt-sheet';
import { TerminalSheet, TerminalSheetMethods } from '../terminal-sheet';
import { ToolPermissionsSheet, ToolPermissionsSheetMethods } from '../tool-permissions-sheet';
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
  isAutoToolPermissionsEnabled?: boolean;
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
  isAutoToolPermissionsEnabled = false,
}: ChatSettingsSheetProps): ReactElement {
  const translate = useTranslation('CHAT.FORM_CHAT_INPUT.CHAT_SETTINGS_SHEET');
  const terminalLabels = useTerminalLabels();
  const toolApprovalModeLabels = useToolApprovalModeLabels();
  const modalRef = useRef<BottomSheetModal>(null);
  const systemPromptSheetRef = useRef<SystemPromptSheetMethods>(null);
  const modelControlsSheetRef = useRef<ModelControlsSheetMethods>(null);
  const toolsSheetRef = useRef<ToolsSheetMethods>(null);
  const toolPermissionsSheetRef = useRef<ToolPermissionsSheetMethods>(null);
  const terminalSheetRef = useRef<TerminalSheetMethods>(null);

  const isModelControlsRowVisible = isModelControlsAvailable(model);

  const { systemPrompt, saveSystemPrompt, isSavedOnServer } = useChatSystemPrompt({ chat });
  const hasSystemPrompt = !!systemPrompt;

  const {
    mode: approvalMode,
    isChanged: isApprovalModeChanged,
    selectMode: selectApprovalMode,
  } = useToolApprovalMode({ chat, isAutoEnabled: isAutoToolPermissionsEnabled });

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

  const handleToolPermissionsRowPress = (): void => {
    closeMenu();
    toolPermissionsSheetRef.current?.present();
  };

  const renderTrigger = ({ onPress }: { onPress: () => void }): ReactElement => (
    <SelectOptionIcon
      iconName='moreDotsInCircle'
      onPress={onPress}
      isSelected={
        selectedToolIds.length > 0 || hasSystemPrompt || (!!isToolPermissionsEnabled && isApprovalModeChanged)
      }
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
                <ActionSheetItem
                  title={translate('TEXT_TOOL_PERMISSIONS')}
                  value={toolApprovalModeLabels[approvalMode].title}
                  iconName='shieldTick'
                  hasSubActions
                  onPress={handleToolPermissionsRowPress}
                />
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
      <ToolPermissionsSheet
        ref={toolPermissionsSheetRef}
        selectedMode={approvalMode}
        isAutoEnabled={isAutoToolPermissionsEnabled}
        onSelectMode={selectApprovalMode}
        onDismiss={() => modalRef.current?.present()}
      />
      <TerminalSheet
        ref={terminalSheetRef}
        terminals={terminals}
        selectedTerminalId={selectedTerminal?.id}
        onSelectTerminal={onSelectTerminal}
        onDismiss={() => modalRef.current?.present()}
      />
    </Fragment>
  );
}
