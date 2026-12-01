import * as Yup from 'yup';
import { serverUrlValidator } from '@open-webui-react-native/mobile/shared/utils/validation';

export class SignInToApiFormSchema {
  public url: string;

  constructor(schema?: Partial<SignInToApiFormSchema>) {
    this.url = schema?.url || '';
  }

  public static get validationSchema(): Yup.ObjectSchema<SignInToApiFormSchema> {
    return Yup.object().shape({
      url: serverUrlValidator().defined(),
    });
  }
}
