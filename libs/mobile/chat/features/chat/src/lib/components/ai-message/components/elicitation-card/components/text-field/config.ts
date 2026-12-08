import { TextInputProps } from 'react-native';
import { ElicitationTextFormat } from '@open-webui-react-native/shared/data-access/api';

// NOTE: The date formats are written as the server expects them, so they are not translated.
export const inputPropsByFormat: Partial<Record<ElicitationTextFormat, TextInputProps>> = {
  [ElicitationTextFormat.EMAIL]: { keyboardType: 'email-address', autoCapitalize: 'none' },
  [ElicitationTextFormat.URI]: { keyboardType: 'url', autoCapitalize: 'none' },
  [ElicitationTextFormat.DATE]: { placeholder: 'YYYY-MM-DD', autoCapitalize: 'none' },
  [ElicitationTextFormat.DATE_TIME]: { placeholder: 'YYYY-MM-DDTHH:mm:ssZ', autoCapitalize: 'none' },
};
