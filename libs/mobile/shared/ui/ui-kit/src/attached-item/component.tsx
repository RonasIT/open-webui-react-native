import { ReactElement } from 'react';
import { StyleProp, TextStyle } from 'react-native';
import { cn } from '@open-webui-react-native/mobile/shared/ui/styles';
import { Icon, IconName } from '../icon';
import { IconButton } from '../icon-button';
import { AppPressable, AppPressableProps } from '../pressable';
import { AppSpinner } from '../spinner';
import { AppText } from '../text';
import { View } from '../view';

interface AttachedItemProps extends AppPressableProps {
  title: string;
  titleStyle?: StyleProp<TextStyle>;
  subTitle: string;
  iconName: IconName;
  onDeletePress?: () => void;
  hasError?: boolean;
  isLoading?: boolean;
}

export function AttachedItem({
  title,
  titleStyle,
  subTitle,
  iconName,
  className,
  onDeletePress,
  hasError,
  isLoading,
  ...restProps
}: AttachedItemProps): ReactElement {
  return (
    <AppPressable
      className={cn('rounded-lg flex-row bg-background-secondary items-center py-6 px-12', className)}
      {...restProps}>
      {isLoading ? (
        <View className='me-16'>
          <AppSpinner size='small' />
        </View>
      ) : (
        <Icon name={iconName} className={cn('me-16', hasError ? 'color-status-danger' : 'color-text-primary')} />
      )}
      <View className='flex-1 flex-col justify-between'>
        <AppText style={titleStyle} className='text-md-sm sm:text-md'>
          {title}
        </AppText>
        <AppText className={cn('text-sm-sm sm:text-sm', hasError ? 'text-status-danger' : 'text-text-secondary')}>
          {subTitle}
        </AppText>
      </View>
      {onDeletePress && (
        <IconButton
          iconName='closeSM'
          hitSlop={8}
          onPress={onDeletePress}
          className='rounded-full bg-background-primary w-24 h-24 p-0 items-center justify-center'
          iconProps={{ className: 'color-text-primary', width: 8 }}
        />
      )}
    </AppPressable>
  );
}
