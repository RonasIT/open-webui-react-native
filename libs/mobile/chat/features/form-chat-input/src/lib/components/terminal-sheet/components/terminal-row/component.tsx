import { ReactElement } from 'react';
import { AppPressable, AppText, Icon } from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import { Terminal } from '@open-webui-react-native/shared/data-access/api';

export interface TerminalRowProps {
  item: Terminal;
  isSelected: boolean;
  onPress: () => void;
}

export function TerminalRow({ item, isSelected, onPress }: TerminalRowProps): ReactElement {
  return (
    <AppPressable onPress={onPress} className='py-12 gap-16 flex-row items-center'>
      <Icon name='console' />
      <AppText numberOfLines={1} className='flex-1'>
        {item.name}
      </AppText>
      {isSelected && <Icon name='checked' />}
    </AppPressable>
  );
}
