import { observable } from '@legendapp/state';
import { i18n } from '@ronas-it/react-native-common-modules/i18n';
import { Alert, AlertButton, AlertOptions, Platform } from 'react-native';
import { isRtlLocale } from '@open-webui-react-native/shared/utils/config';

export interface AlertConfig {
  title: string;
  message?: string;
  buttons: Array<AlertButton>;
}

export const alertState$ = observable<AlertConfig | null>(null);

class AlertService {
  public show({
    title,
    message,
    buttons,
    options,
  }: {
    title: string;
    message?: string;
    buttons?: Array<AlertButton>;
    options?: AlertOptions;
  }): void {
    if (isRtlLocale(i18n.locale)) {
      // NOTE: Alert.alert adds this button itself, without it the custom alert cannot be closed.
      alertState$.set({
        title,
        message,
        buttons: buttons?.length ? buttons : [{ text: i18n.t('SHARED.COMMON.BUTTON_OK') }],
      });

      return;
    }

    if (Platform.OS === 'web') {
      alert(message);
    } else {
      Alert.alert(title, message, buttons, options);
    }
  }

  public confirm({
    title,
    message,
    onConfirm,
    onCancel,
    cancelButtonText,
    confirmButtonText,
    confirmButtonStyle,
    options,
    cancelButtonShown = true,
  }: {
    title: string;
    message?: string;
    onConfirm?: () => void;
    onCancel?: () => void;
    cancelButtonText?: string;
    confirmButtonText?: string;
    confirmButtonStyle?: AlertButton['style'];
    options?: AlertOptions;
    cancelButtonShown?: boolean;
  }): void {
    const buttons: Array<AlertButton> = [];

    if (cancelButtonShown) {
      buttons.push({
        text: cancelButtonText || i18n.t('SHARED.COMMON.BUTTON_CANCEL'),
        onPress: onCancel,
        style: 'cancel',
      });
    }

    buttons.push({
      text: confirmButtonText || i18n.t('SHARED.COMMON.BUTTON_CONFIRM'),
      onPress: onConfirm,
      style: confirmButtonStyle,
    });

    if (isRtlLocale(i18n.locale)) {
      alertState$.set({ title, message, buttons });

      return;
    }

    Alert.alert(title, message, buttons, options);
  }
}

export const alertService = new AlertService();
