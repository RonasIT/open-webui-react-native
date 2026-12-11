import { Platform, TextInputProps } from 'react-native';
import { ElicitationTextFormat } from '@open-webui-react-native/shared/data-access/api';

// NOTE: The date formats are written as the server expects them, so they are not translated.
export const inputPropsByFormat: Partial<Record<ElicitationTextFormat, TextInputProps>> = {
  // NOTE: On Android a field with the email keyboard gets the Google Password Manager offer ("Use your saved
  // password") on the first tap, even with `autoComplete='off'` and `importantForAutofill='no'` set. Only the
  // email keyboard does it: the url and the text keyboards do not. So Android keeps the plain keyboard here.
  [ElicitationTextFormat.EMAIL]: Platform.select({
    ios: { keyboardType: 'email-address', autoCapitalize: 'none' },
    default: { autoCapitalize: 'none' },
  }),
  [ElicitationTextFormat.URI]: { keyboardType: 'url', autoCapitalize: 'none' },
  [ElicitationTextFormat.DATE]: { placeholder: 'YYYY-MM-DD', autoCapitalize: 'none' },
  [ElicitationTextFormat.DATE_TIME]: { placeholder: 'YYYY-MM-DDTHH:mm:ssZ', autoCapitalize: 'none' },
};
