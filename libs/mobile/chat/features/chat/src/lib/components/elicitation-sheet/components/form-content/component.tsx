import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { ComponentType, ReactElement } from 'react';
import { useForm } from 'react-hook-form';
import { AppText } from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import {
  answerElicitation,
  buildElicitationContent,
  ElicitationAction,
} from '@open-webui-react-native/shared/data-access/api';
import { ElicitationContentProps, ElicitationFieldProps, ElicitationFormValues } from '../../types';
import { ContentLayout } from '../content-layout';
import { elicitationFieldComponentByKind } from './config';

export function FormContent({ elicitation }: ElicitationContentProps): ReactElement {
  const translate = useTranslation('CHAT.ELICITATION_SHEET');

  const { interactionId } = elicitation;
  // NOTE: `undefined` means the form has a field the app cannot show, so there is nothing to submit; an
  // empty array is a form with nothing to fill in, which is submitted as it is.
  const isSupported = elicitation.fields !== undefined;
  const fields = elicitation.fields ?? [];

  const { control, handleSubmit } = useForm<ElicitationFormValues>({
    // NOTE: Indexed like the fields, not keyed by the server's property names: a name with a dot would be
    // read by React Hook Form as a path into a nested object.
    defaultValues: { values: fields.map((field) => field.defaultValue) },
    // NOTE: A form that cannot be sent shows the reason under the fields it stops at; it does not open the keyboard.
    shouldFocusError: false,
  });

  const handleSubmitPress = handleSubmit(({ values }) =>
    answerElicitation(interactionId, {
      action: ElicitationAction.ACCEPT,
      content: buildElicitationContent(fields, values),
    }),
  );

  return (
    <ContentLayout elicitation={elicitation} onSubmitPress={isSupported ? handleSubmitPress : undefined}>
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
    </ContentLayout>
  );
}
