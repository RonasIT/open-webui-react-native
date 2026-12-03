import { i18n } from '@ronas-it/react-native-common-modules/i18n';
import * as Yup from 'yup';
import { BaseFormSchema, FormValues } from '@open-webui-react-native/mobile/shared/utils/form';
import { emailValidator } from '@open-webui-react-native/mobile/shared/utils/validation';

export class SignInFormSchema implements BaseFormSchema<SignInFormSchema> {
  public email: string;
  public username: string;
  public password: string;

  public get formValues(): FormValues<SignInFormSchema> {
    return {
      email: this.email,
      username: this.username,
      password: this.password,
    };
  }

  constructor(schema?: Partial<SignInFormSchema>) {
    this.email = schema?.email || '';
    this.username = schema?.username || '';
    this.password = schema?.password || '';
  }

  // NOTE: Only the fields of the current mode are checked; the other mode keeps its value untouched.
  public static validationSchema(params: { isLdap: boolean }): Yup.ObjectSchema<FormValues<SignInFormSchema>> {
    return Yup.object().shape({
      email: params.isLdap
        ? Yup.string().defined()
        : emailValidator().required(i18n.t('SHARED.VALIDATION.TEXT_REQUIRED_EMAIL')),
      username: params.isLdap
        ? Yup.string().trim().required(i18n.t('SHARED.VALIDATION.TEXT_REQUIRED_USERNAME'))
        : Yup.string().defined(),
      password: Yup.string().required(i18n.t('SHARED.VALIDATION.TEXT_REQUIRED_PASSWORD')),
    });
  }
}
