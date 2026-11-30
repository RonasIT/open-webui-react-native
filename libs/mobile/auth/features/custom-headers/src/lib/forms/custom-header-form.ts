import { i18n } from '@ronas-it/react-native-common-modules/i18n';
import * as Yup from 'yup';
import { BaseFormSchema, FormValues } from '@open-webui-react-native/mobile/shared/utils/form';
import { ReservedHeaderName } from '../enums';

interface ValidationParams {
  // NOTE: The names of the other headers in the list: a header's own name does not count when it is edited.
  takenNames: Array<string>;
}

const reservedNames = Object.values(ReservedHeaderName).map((name) => name.toLowerCase());

export class CustomHeaderFormSchema implements BaseFormSchema<CustomHeaderFormSchema> {
  public name: string;
  public value: string;

  constructor(schema?: Partial<CustomHeaderFormSchema>) {
    this.name = schema?.name || '';
    this.value = schema?.value || '';
  }

  public get formValues(): FormValues<CustomHeaderFormSchema> {
    return { name: this.name, value: this.value };
  }

  public static validationSchema({ takenNames }: ValidationParams): Yup.ObjectSchema<FormValues<CustomHeaderFormSchema>> {
    const lowerCaseTakenNames = takenNames.map((name) => name.toLowerCase());

    return Yup.object().shape({
      name: Yup.string()
        .trim()
        .required(i18n.t('AUTH.CUSTOM_HEADERS.CUSTOM_HEADER_SHEET.VALIDATION.TEXT_NAME_REQUIRED'))
        .test(
          'is-not-reserved',
          i18n.t('AUTH.CUSTOM_HEADERS.CUSTOM_HEADER_SHEET.VALIDATION.TEXT_NAME_RESERVED'),
          (name) => !reservedNames.includes(name.toLowerCase()),
        )
        .test(
          'is-unique',
          i18n.t('AUTH.CUSTOM_HEADERS.CUSTOM_HEADER_SHEET.VALIDATION.TEXT_NAME_TAKEN'),
          (name) => !lowerCaseTakenNames.includes(name.toLowerCase()),
        ),
      value: Yup.string()
        .trim()
        .required(i18n.t('AUTH.CUSTOM_HEADERS.CUSTOM_HEADER_SHEET.VALIDATION.TEXT_VALUE_REQUIRED')),
    });
  }
}
