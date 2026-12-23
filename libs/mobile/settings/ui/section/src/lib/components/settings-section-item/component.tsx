import { Fragment, ReactElement } from 'react';
import { cn } from '@open-webui-react-native/mobile/shared/ui/styles';
import { AppPressable, AppSwitch, AppText, Icon, View } from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import { SettingsSectionOption } from '../../types';

interface SettingsSectionItemProps {
  option: SettingsSectionOption;
}

export function SettingsSectionItem({ option }: SettingsSectionItemProps): ReactElement {
  const { label, iconName, isDanger, isInactive } = option;

  const titleContent = (
    <Fragment>
      {iconName && <Icon name={iconName} className={cn('shrink-0', isDanger && 'color-status-danger')} />}
      <AppText
        // NOTE: Without it Android may cut the last word of an Arabic label when the screen opens again. A switch label
        // is long and has to wrap.
        numberOfLines={option.type === 'switch' ? undefined : 1}
        className={cn(isDanger && 'text-status-danger')}>
        {label}
      </AppText>
    </Fragment>
  );

  if (option.type === 'switch') {
    return (
      <View
        className={cn(
          'flex-row items-center justify-between gap-12 px-content-offset py-10',
          isInactive && 'opacity-30',
        )}>
        <View className='shrink flex-1 flex-row items-center gap-12'>{titleContent}</View>
        <AppSwitch value={option.isEnabled} onValueChange={option.onValueChange} />
      </View>
    );
  }

  return (
    <AppPressable
      onPress={option.onPress}
      className={cn(
        'flex-row items-center justify-between gap-12 px-content-offset py-14 active:opacity-100 active:bg-background-secondary',
        isInactive && 'opacity-30 active:opacity-30',
      )}>
      <View className='shrink-0 flex-row items-center gap-12'>{titleContent}</View>
      {option.type !== 'action' && (
        <View className='min-w-0 flex-1 flex-row items-center justify-end gap-8'>
          {!!option.value && (
            <AppText numberOfLines={1} className='shrink text-right text-text-secondary'>
              {option.value}
            </AppText>
          )}
          {option.accessoryRight}
          <Icon name='chevronRight' className='shrink-0 color-text-secondary' />
        </View>
      )}
    </AppPressable>
  );
}
