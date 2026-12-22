import { useSelector } from '@legendapp/state/react';
import { ReactElement } from 'react';
import { AlertButton, Platform } from 'react-native';
import Modal from 'react-native-modal';
import Animated, { FadeIn } from 'react-native-reanimated';
import { FullWindowOverlay } from 'react-native-screens';
import { cn } from '@open-webui-react-native/mobile/shared/ui/styles';
import { alertState$ } from '@open-webui-react-native/shared/utils/alert-service';
import { AppPressable } from '../pressable';
import { AppText } from '../text';
import { View } from '../view';

const handleButtonPress = (button: AlertButton): void => {
  alertState$.set(null);
  button.onPress?.();
};

export function AppAlert(): ReactElement | null {
  const alert = useSelector(alertState$);

  const dialog = alert && (
    <View className='bg-background-primary px-24 py-20 rounded-xl border border-text-secondary gap-16'>
      <AppText className='text-md-sm sm:text-md font-medium'>{alert.title}</AppText>
      {alert.message && <AppText className='text-sm-sm sm:text-sm text-text-secondary'>{alert.message}</AppText>}
      {!!alert.buttons.length && (
        <View className='flex-row flex-wrap justify-end gap-8'>
          {alert.buttons.map((button, index) => (
            <AppPressable
              key={`${button.text ?? ''}-${index}`}
              className='px-12 py-8 active:opacity-70'
              onPress={() => handleButtonPress(button)}>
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

  // NOTE: iOS cannot present a Modal over an open Modal: the alert stays hidden and the screen stops taking touches.
  if (Platform.OS === 'ios') {
    return dialog ? (
      <FullWindowOverlay unstable_accessibilityContainerViewIsModal>
        <Animated.View entering={FadeIn} className='flex-1 justify-center bg-black/50 px-24'>
          {dialog}
        </Animated.View>
      </FullWindowOverlay>
    ) : null;
  }

  return (
    <Modal
      isVisible={Boolean(alert)}
      backdropOpacity={0.5}
      backdropTransitionOutTiming={1}
      animationIn='fadeIn'
      className='mx-24'>
      {dialog}
    </Modal>
  );
}
