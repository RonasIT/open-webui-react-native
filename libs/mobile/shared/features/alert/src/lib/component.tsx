import { useSelector } from '@legendapp/state/react';
import { ReactElement, useEffect } from 'react';
import { AlertButton, Keyboard, Platform } from 'react-native';
import Modal from 'react-native-modal';
import Animated, { FadeIn } from 'react-native-reanimated';
import { FullWindowOverlay } from 'react-native-screens';
import { AlertDialog } from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import { alertState$ } from '@open-webui-react-native/shared/data-access/alert-service';

const handleButtonPress = (button: AlertButton): void => {
  alertState$.set(null);
  button.onPress?.();
};

export function AppAlert(): ReactElement | null {
  const alert = useSelector(alertState$);

  const dialog = alert && <AlertDialog {...alert} onButtonPress={handleButtonPress} />;

  useEffect(() => {
    // NOTE: the iOS overlay sits under the keyboard, which would cover the buttons.
    if (alert) Keyboard.dismiss();
  }, [alert]);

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
