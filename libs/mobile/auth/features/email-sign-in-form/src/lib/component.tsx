import { yupResolver } from '@hookform/resolvers/yup';
import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { ReactElement, useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { TextInput } from 'react-native';
import { useMfaNavigation } from '@open-webui-react-native/mobile/auth/features/use-mfa-navigation';
import {
  AppButton,
  AppPressable,
  AppText,
  View,
  FormFloatedLabelInput,
} from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import { FormValues } from '@open-webui-react-native/mobile/shared/utils/form';
import { authApi, MfaChallenge, MfaNextStep, SignInResponse } from '@open-webui-react-native/shared/data-access/api';
import { ToastService } from '@open-webui-react-native/shared/utils/toast-service';
import { emailFormConfig } from './config';
import { SignInMode } from './enums';
import { SignInFormSchema } from './forms';
import { getInitialSignInMode, rememberSignInMode } from './utils';

interface EmailSignInFormProps {
  apiUrl: string;
  isEmailEnabled: boolean;
  isLdapEnabled: boolean;
  onSuccess: () => void;
}

export function EmailSignInForm({
  apiUrl,
  isEmailEnabled,
  isLdapEnabled,
  onSuccess,
}: EmailSignInFormProps): ReactElement {
  const translate = useTranslation('AUTH.SIGN_IN.EMAIL_FORM');
  const { openStep } = useMfaNavigation();
  const passwordRef = useRef<TextInput>(null);
  const [mode, setMode] = useState(() => getInitialSignInMode(apiUrl, isLdapEnabled, isEmailEnabled));

  const isLdap = mode === SignInMode.LDAP;
  const validationSchema = SignInFormSchema.validationSchema({ isLdap });

  // NOTE: The resolver follows the mode on every render, but `formState.isValid` is not recomputed on a mode
  // switch, so the button checks the current values against the current mode's schema itself.
  const { control, handleSubmit } = useForm<FormValues<SignInFormSchema>>({
    defaultValues: new SignInFormSchema().formValues,
    resolver: yupResolver(validationSchema),
  });
  const values = useWatch({ control });
  const isValid = validationSchema.isValidSync(values);
  const canSwitchMode = isLdapEnabled && isEmailEnabled;

  const handleSignInSuccess = (response: SignInResponse): void => {
    rememberSignInMode(apiUrl, mode);

    if (response.nextStep === MfaNextStep.PENDING) {
      ToastService.showError(translate('TEXT_ACCOUNT_PENDING_APPROVAL'));

      return;
    }

    if (response.challengeToken && response.nextStep) {
      openStep(
        new MfaChallenge({
          nextStep: response.nextStep,
          challengeToken: response.challengeToken,
        }),
      );

      return;
    }

    if (response.token) {
      onSuccess();
    }
  };

  const emailSignIn = authApi.useSignInWithEmailPassword({ onSuccess: handleSignInSuccess });
  const ldapSignIn = authApi.useSignInWithLdap({ onSuccess: handleSignInSuccess });
  const isPending = emailSignIn.isPending || ldapSignIn.isPending;

  const onSubmit = (form: FormValues<SignInFormSchema>): void => {
    if (isLdap) {
      ldapSignIn.mutate({ user: form.username.trim(), password: form.password });
    } else {
      emailSignIn.mutate({ email: form.email, password: form.password });
    }
  };

  const handleSwitchMode = (): void => setMode(isLdap ? SignInMode.EMAIL : SignInMode.LDAP);

  return (
    <View className='w-full gap-8'>
      {isLdap ? (
        <FormFloatedLabelInput
          key='username'
          name='username'
          testID='sign-in-username'
          control={control}
          autoCapitalize='none'
          autoCorrect={false}
          secureTextEntry={false}
          returnKeyType='next'
          label={translate('TEXT_USERNAME')}
          onSubmitEditing={() => passwordRef.current?.focus()}
          enablesReturnKeyAutomatically={true}
        />
      ) : (
        <FormFloatedLabelInput
          key='email'
          name='email'
          testID='sign-in-email'
          control={control}
          autoCapitalize='none'
          autoCorrect={false}
          secureTextEntry={false}
          returnKeyType='next'
          keyboardType='email-address'
          placeholder={emailFormConfig.emailPlaceholder}
          label={translate('TEXT_EMAIL_ADDRESS')}
          onSubmitEditing={() => passwordRef.current?.focus()}
          enablesReturnKeyAutomatically={true}
        />
      )}
      <FormFloatedLabelInput
        name='password'
        testID='sign-in-password'
        control={control}
        inputRef={passwordRef}
        autoCapitalize='none'
        autoCorrect={false}
        returnKeyType='done'
        placeholder={translate('TEXT_ENTER_YOUR_PASSWORD')}
        label={translate('TEXT_PASSWORD')}
        isPassword
      />
      <AppButton
        text={translate('BUTTON_SIGN_IN')}
        testID='sign-in-submit'
        disabled={!isValid}
        isLoading={isPending}
        className='mt-16'
        onPress={handleSubmit(onSubmit)}
      />
      {canSwitchMode && (
        <AppPressable
          testID='sign-in-switch-mode'
          className='self-center pt-16'
          onPress={handleSwitchMode}
          disabled={isPending}
          hitSlop={12}>
          <AppText className='text-sm-sm sm:text-sm text-brand-primary text-center'>
            {translate(isLdap ? 'BUTTON_CONTINUE_WITH_EMAIL' : 'BUTTON_CONTINUE_WITH_LDAP')}
          </AppText>
        </AppPressable>
      )}
    </View>
  );
}
