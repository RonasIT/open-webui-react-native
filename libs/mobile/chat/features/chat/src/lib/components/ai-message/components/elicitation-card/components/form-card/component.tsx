import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { ComponentType, ReactElement } from 'react';
import { useForm } from 'react-hook-form';
import { AppText } from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import {
  answerElicitation,
  buildElicitationContent,
  ElicitationAction,
  ElicitationValueError,
  getElicitationDefaultValues,
} from '@open-webui-react-native/shared/data-access/api';
import { ElicitationCardContentProps, ElicitationFieldProps, ElicitationFormValues } from '../../types';
import { CardLayout } from '../card-layout';
import { InvalidFields } from '../invalid-fields';
import { elicitationFieldComponentByKind } from './config';

export function FormCard({ elicitation }: ElicitationCardContentProps): ReactElement {
  const translate = useTranslation('CHAT.AI_MESSAGE.ELICITATION_CARD');

  const { interactionId } = elicitation;
  // NOTE: `undefined` means the form has a field the app cannot show, so there is nothing to submit; an
  // empty array is a form with nothing to fill in, which is submitted as it is.
  const isSupported = elicitation.fields !== undefined;
  const fields = elicitation.fields ?? [];

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ElicitationFormValues>({
    defaultValues: { values: getElicitationDefaultValues(fields) },
    // NOTE: A form that cannot be sent only marks the fields it stops at; it does not open the keyboard.
    shouldFocusError: false,
  });

  const handleSubmitPress = handleSubmit(({ values }) =>
    answerElicitation(interactionId, {
      action: ElicitationAction.ACCEPT,
      content: buildElicitationContent(fields, values),
    }),
  );

  // NOTE: Only a wrong number of choices is told under the form; every other error is shown on the field itself.
  const invalidChoiceFields = fields.filter(
    (_, index) => errors.values?.[index]?.message === ElicitationValueError.CHOICE_COUNT,
  );

  return (
    <CardLayout elicitation={elicitation} onSubmitPress={isSupported ? handleSubmitPress : undefined}>
      {!isSupported && (
        <AppText className='text-sm-sm sm:text-sm text-text-secondary'>
          {translate('TEXT_UNSUPPORTED_INPUT_FORMAT')}
        </AppText>
      )}
      {fields.map((field, index) => {
        // NOTE: TypeScript cannot tie `field.kind` to the props of the component the record returns for it.
        const FieldComponent = elicitationFieldComponentByKind[field.kind] as ComponentType<ElicitationFieldProps>;

        return <FieldComponent
          key={field.key}
          field={field}
          name={`values.${index}`}
          control={control} />;
      })}
      {!!invalidChoiceFields.length && <InvalidFields fields={invalidChoiceFields} />}
    </CardLayout>
  );
}
