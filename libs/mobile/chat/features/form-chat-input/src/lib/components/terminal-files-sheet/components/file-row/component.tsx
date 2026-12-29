import { ReactElement } from 'react';
import { AppPressable, AppSpinner, AppText, Icon, IconName } from '@open-webui-react-native/mobile/shared/ui/ui-kit';

interface FileRowProps {
  name: string;
  iconName: IconName;
  onPress: () => void;
  isLoading?: boolean;
  isDisabled?: boolean;
}

export function FileRow({ name, iconName, onPress, isLoading, isDisabled }: FileRowProps): ReactElement {
  return (
    <AppPressable
      onPress={onPress}
      disabled={isDisabled}
      className='flex-row items-center gap-16 py-12'>
      <Icon name={iconName} className='shrink-0' />
      <AppText numberOfLines={1} className='flex-1'>
        {name}
      </AppText>
      {isLoading && <AppSpinner size='small' />}
    </AppPressable>
  );
}
