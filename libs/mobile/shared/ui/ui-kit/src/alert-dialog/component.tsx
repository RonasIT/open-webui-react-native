import { ReactElement } from 'react';
import { AlertButton } from 'react-native';
import { cn } from '@open-webui-react-native/mobile/shared/ui/styles';
import { AppPressable } from '../pressable';
import { AppText } from '../text';
import { View } from '../view';

interface AlertDialogProps {
  title: string;
  message?: string;
  buttons: Array<AlertButton>;
  onButtonPress: (button: AlertButton) => void;
}

export function AlertDialog({ title, message, buttons, onButtonPress }: AlertDialogProps): ReactElement {
  return (
    <View className='bg-background-primary px-24 py-20 rounded-xl border border-text-secondary gap-16'>
      <AppText className='text-md-sm sm:text-md font-medium'>{title}</AppText>
      {message && <AppText className='text-sm-sm sm:text-sm text-text-secondary'>{message}</AppText>}
      {!!buttons.length && (
        <View className='flex-row flex-wrap justify-end gap-8'>
          {buttons.map((button, index) => (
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
