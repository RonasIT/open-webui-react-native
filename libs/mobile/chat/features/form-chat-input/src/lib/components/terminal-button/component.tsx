import { Fragment, ReactElement, useRef } from 'react';
import { cn } from '@open-webui-react-native/mobile/shared/ui/styles';
import { AppPressable, AppText, Icon } from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import { Terminal } from '@open-webui-react-native/shared/data-access/api';
import { TerminalSheet, TerminalSheetMethods } from '../terminal-sheet';

export interface TerminalButtonProps {
  terminals: Array<Terminal>;
  selectedTerminal?: Terminal;
  onSelectTerminal: (id?: string) => void;
  disabled?: boolean;
}

export function TerminalButton({
  terminals,
  selectedTerminal,
  onSelectTerminal,
  disabled,
}: TerminalButtonProps): ReactElement {
  const terminalSheetRef = useRef<TerminalSheetMethods>(null);

  return (
    <Fragment>
      <AppPressable
        hitSlop={8}
        disabled={disabled}
        onPress={() => terminalSheetRef.current?.present()}
        className='shrink flex-row items-center gap-4 disabled:opacity-30'>
        <Icon name='terminalSquare' className={cn(selectedTerminal && 'color-brand-primary')} />
        {selectedTerminal && (
          <AppText numberOfLines={1} className='shrink text-sm-sm sm:text-sm text-brand-primary'>
            {selectedTerminal.name}
          </AppText>
        )}
      </AppPressable>
      <TerminalSheet
        ref={terminalSheetRef}
        terminals={terminals}
        selectedTerminalId={selectedTerminal?.id}
        onSelectTerminal={onSelectTerminal}
      />
    </Fragment>
  );
}
