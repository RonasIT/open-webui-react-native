import { ReactElement } from 'react';
import { AlertButton } from 'react-native';
import { cn } from '@open-webui-react-native/mobile/shared/ui/styles';
import { AlertConfig } from '@open-webui-react-native/shared/utils/alert-service';
import { AppPressable } from '../../../pressable';
import { AppText } from '../../../text';
import { View } from '../../../view';

interface AlertDialogProps {
  alert: AlertConfig;
  onButtonPress: (button: AlertButton) => void;
}

export function AlertDialog({ alert, onButtonPress }: AlertDialogProps): ReactElement {
  return (
    <View className='bg-background-primary px-24 py-20 rounded-xl border border-text-secondary gap-16'>
      <AppText className='text-md-sm sm:text-md font-medium'>{alert.title}</AppText>
      {alert.message && <AppText className='text-sm-sm sm:text-sm text-text-secondary'>{alert.message}</AppText>}
      {!!alert.buttons.length && (
        <View className='flex-row flex-wrap justify-end gap-8'>
          {alert.buttons.map((button, index) => (
            <AppPressable
              key={`${button.text ?? ''}-${index}`}
              className='px-12 py-8 active:opacity-70'
              onPress={() => onButtonPress(button)}>
              <AppText
                className={cn(
                  'text-md-sm sm:text-md font-medium',
                  button.style === 'destructive' ? 'text-status-danger' : 'text-brand-primary',
                )}>
                {button.text}
              </AppText>
            </AppPressable>
          ))}
        </View>
      )}
    </View>
  );
}
