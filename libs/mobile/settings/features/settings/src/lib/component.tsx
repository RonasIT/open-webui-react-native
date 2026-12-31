import { useSelector } from '@legendapp/state/react';
import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { compact } from 'lodash-es';
import { ReactElement, useMemo, useRef } from 'react';
import {
  ContactSupportSheet,
  ContactSupportSheetMethods,
} from '@open-webui-react-native/mobile/settings/features/contact-support-sheet';
import { SettingsSection, SettingsSectionOption } from '@open-webui-react-native/mobile/settings/ui/section';
import { useInAppPurchasesContext } from '@open-webui-react-native/mobile/shared/features/in-app-purchases-provider';
import { useLogout } from '@open-webui-react-native/mobile/shared/features/use-logout';
import { useSetSelectedModel } from '@open-webui-react-native/mobile/shared/features/use-set-selected-model';
import { ltrTextStyle } from '@open-webui-react-native/mobile/shared/ui/styles';
import {
  AppButton,
  Avatar,
  FullScreenSearchModal,
  FullScreenSearchModalMethods,
  View,
} from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import { navigationConfig, openLink } from '@open-webui-react-native/mobile/shared/utils/navigation';
import { alertService } from '@open-webui-react-native/shared/data-access/alert-service';
import {
  authApi,
  chatApi,
  getSelectableModels,
  getServerImageSource,
  isInterfaceSettingsPermitted,
  isSystemPromptSettingPermitted,
  isTemporaryChatEnforced,
  modelsApi,
  UiSettings,
  UserSettings,
  usersApi,
} from '@open-webui-react-native/shared/data-access/api';
import { appState$ } from '@open-webui-react-native/shared/data-access/app-state';
import { withOfflineGuard } from '@open-webui-react-native/shared/features/network';
import {
  availableLanguages,
  availableMarkdownRenderers,
  constants,
  LanguageCode,
  MarkdownRenderer,
} from '@open-webui-react-native/shared/utils/config';
import { hapticFeedbackService } from '@open-webui-react-native/shared/utils/haptic-feedback-service';
import { useNavigateOnce } from '@open-webui-react-native/shared/utils/navigation';
import { storeReviewService } from '@open-webui-react-native/shared/utils/store-review-service';
import { ToastService } from '@open-webui-react-native/shared/utils/toast-service';
import {
  AppVersionFooter,
  ChangePasswordSheet,
  ChangePasswordSheetMethods,
  DefaultSystemPromptSheet,
  DefaultSystemPromptSheetMethods,
  ProfileAvatarSheet,
  ProfileAvatarSheetMethods,
  ProfileNameSheet,
  ProfileNameSheetMethods,
  SelectionSheet,
  SelectionSheetMethods,
} from './components';
import { useExportAllChats } from './hooks';

// NOTE: Work in progress, not all features are implemented yet.
export function Settings(): ReactElement {
  const translate = useTranslation('APP.SETTINGS_SCREEN');
  const locale = useSelector(appState$.locale);
  const markdownRenderer = useSelector(appState$.markdownRenderer);
  const isHapticFeedbackEnabled = useSelector(appState$.isHapticFeedbackEnabled);
  const isOfflineMode = useSelector(appState$.isOfflineMode);
  const { logout } = useLogout();
  const { openSupportSheet } = useInAppPurchasesContext();
  const navigateOnce = useNavigateOnce();

  const { data: profile, isError: isProfileError } = authApi.useGetProfile();
  const { data: models, isError: isModelsError } = modelsApi.useGetModels();
  const { data: settings, isError: isSettingsError } = usersApi.useGetUserSettings();
  const { mutate: updateUserSettings } = usersApi.useUpdateUserSettings({
    onError: () => ToastService.showError(),
  });
  const { modelId: defaultModelId, modelName: defaultModelName } = useSetSelectedModel();
  const { mutate: archiveAllChats, isPending: isArchivingAllChats } = chatApi.useArchiveAllChats({
    onError: () => ToastService.showError(),
  });
  const { mutate: deleteAllChats, isPending: isDeletingAllChats } = chatApi.useDeleteAllChats({
    onError: () => ToastService.showError(),
  });
  const { exportAllChats, isExporting: isExportingAllChats } = useExportAllChats();

  const profileAvatarSheetRef = useRef<ProfileAvatarSheetMethods>(null);
  const profileNameSheetRef = useRef<ProfileNameSheetMethods>(null);
  const defaultModelModalRef = useRef<FullScreenSearchModalMethods>(null);
  const defaultSystemPromptSheetRef = useRef<DefaultSystemPromptSheetMethods>(null);
  const changePasswordSheetRef = useRef<ChangePasswordSheetMethods>(null);
  const contactSupportSheetRef = useRef<ContactSupportSheetMethods>(null);
  const languageSheetRef = useRef<SelectionSheetMethods>(null);
  const markdownRendererSheetRef = useRef<SelectionSheetMethods>(null);

  const selectableModels = useMemo(() => getSelectableModels(models), [models]);

  const avatarSource = profile?.profileImageUrl ? getServerImageSource(profile.profileImageUrl) : undefined;
  const languageLabel = availableLanguages.find(({ code }) => code === locale)?.label;
  const markdownRendererOption = availableMarkdownRenderers.find(({ code }) => code === markdownRenderer);

  const isGeneralDataError = isSettingsError || isModelsError;
  const defaultModelValue = isGeneralDataError
    ? translate('TEXT_LOAD_ERROR')
    : (defaultModelName ?? translate('TEXT_NOT_SET'));
  const defaultSystemPromptValue = isSettingsError ? translate('TEXT_LOAD_ERROR') : settings?.ui.system;
  const profileNameValue = isProfileError ? translate('TEXT_LOAD_ERROR') : profile?.name;

  const isWebSearchAlwaysOnEnabled = settings?.ui.webSearch ?? false;
  const isMessageQueueEnabled = settings?.ui.enableMessageQueue ?? true;
  const isChatBubbleUIEnabled = settings?.ui.chatBubble ?? true;
  const isTemporaryChatByDefaultEnabled = settings?.ui.temporaryChatByDefault ?? false;
  const isUserMessageMarkdownEnabled = settings?.ui.renderMarkdownInUserMessages ?? true;

  const languageItems = availableLanguages.map(({ code, label }) => ({ value: code, label }));
  const markdownRendererItems = availableMarkdownRenderers.map(({ code, labelKey }) => ({
    value: code,
    label: translate(labelKey),
  }));

  const handleLanguageChange = (value: LanguageCode): void => {
    appState$.setLocale(value);
  };

  const handleDefaultModelChange = withOfflineGuard((modelId: string): void => {
    updateUserSettings(new UserSettings({ ui: new UiSettings({ models: [modelId] }) }));
  });

  const handleDefaultSystemPromptChange = (systemPrompt: string): void => {
    updateUserSettings(new UserSettings({ ui: new UiSettings({ system: systemPrompt }) }));
  };

  const handleMarkdownRendererChange = (value: MarkdownRenderer): void => {
    appState$.setMarkdownRenderer(value);
  };

  const createUiSettingToggleHandler = <K extends keyof UiSettings>(key: K): ((value: UiSettings[K]) => void) =>
    withOfflineGuard((value: UiSettings[K]): void => {
      updateUserSettings(new UserSettings({ ui: new UiSettings({ [key]: value }) }));
    });

  const handleArchivedChatsPress = withOfflineGuard((): void =>
    navigateOnce(`${navigationConfig.main.chat.index}/${navigationConfig.main.chat.archivedChats}`),
  );

  const handleRequestDeleteAccountPress = (): void => {
    alertService.show({
      title: translate('TEXT_DELETE_ACCOUNT_TITLE'),
      message: translate('TEXT_DELETE_ACCOUNT_MESSAGE'),
      buttons: [
        { text: translate('BUTTON_DELETE_ACCOUNT'), style: 'destructive', onPress: handleDeleteAccountPress },
        { text: translate('BUTTON_DONT_DELETE'), style: 'cancel' },
      ],
      options: {
        userInterfaceStyle: 'dark',
      },
    });
  };

  const handleDeleteAccountPress = (): void => {
    hapticFeedbackService.trigger();
    ToastService.show(translate('TEXT_ACCOUNT_DELETION_REQUEST'));
  };

  const handleLogoutPress = (): void => {
    hapticFeedbackService.trigger();
    logout({ shouldClearProxyCredentials: true });
  };

  const handleRequestLogoutPress = (): void => {
    alertService.show({
      title: translate('TEXT_LOGOUT_TITLE'),
      message: translate('TEXT_LOGOUT_MESSAGE'),
      buttons: [
        { text: translate('BUTTON_LOGOUT'), style: 'destructive', onPress: handleLogoutPress },
        { text: translate('BUTTON_CANCEL'), style: 'cancel' },
      ],
      options: {
        userInterfaceStyle: 'dark',
      },
    });
  };

  const createChatActionHandler = ({
    isPending,
    action,
    confirm,
  }: {
    isPending: boolean;
    action: () => void;
    confirm?: { title: string; message: string; confirmButtonStyle?: 'destructive' };
  }): (() => void) => {
    // NOTE: Checked again on confirm, as the network may drop while the alert is open.
    const guardedAction = withOfflineGuard((): void => {
      if (!isPending) {
        action();
      }
    });

    return withOfflineGuard((): void => {
      if (confirm) {
        alertService.confirm({ ...confirm, onConfirm: guardedAction });
      } else {
        guardedAction();
      }
    });
  };

  const handleArchiveAllChatsPress = createChatActionHandler({
    isPending: isArchivingAllChats,
    action: archiveAllChats,
    confirm: {
      title: translate('TEXT_ARCHIVE_ALL_CHATS_TITLE'),
      message: translate('TEXT_ARCHIVE_ALL_CHATS_MESSAGE'),
    },
  });

  const handleDeleteAllChatsPress = createChatActionHandler({
    isPending: isDeletingAllChats,
    action: deleteAllChats,
    confirm: {
      title: translate('TEXT_DELETE_ALL_CHATS_TITLE'),
      message: translate('TEXT_DELETE_ALL_CHATS_MESSAGE'),
      confirmButtonStyle: 'destructive',
    },
  });

  const handleExportAllChatsPress = createChatActionHandler({
    isPending: isExportingAllChats,
    action: exportAllChats,
  });

  const isInterfaceEditable = isInterfaceSettingsPermitted();

  const generalOptions: Array<SettingsSectionOption> = compact([
    isInterfaceEditable && {
      label: translate('TEXT_DEFAULT_MODEL'),
      value: defaultModelValue,
      isInactive: isOfflineMode,
      onPress: withOfflineGuard(() => defaultModelModalRef.current?.present()),
    },
    isSystemPromptSettingPermitted() && {
      label: translate('TEXT_DEFAULT_SYSTEM_PROMPT'),
      value: defaultSystemPromptValue,
      isInactive: isOfflineMode,
      onPress: withOfflineGuard(() => defaultSystemPromptSheetRef.current?.present()),
    },
    {
      label: translate('TEXT_LANGUAGE'),
      value: languageLabel,
      onPress: () => languageSheetRef.current?.present(),
    },
  ]);

  const profileOptions: Array<SettingsSectionOption> = [
    {
      label: translate('TEXT_PROFILE_NAME'),
      value: profileNameValue,
      isInactive: isOfflineMode,
      onPress: withOfflineGuard(() => profileNameSheetRef.current?.present()),
    },
    {
      label: translate('TEXT_AVATAR'),
      accessoryRight: <Avatar source={avatarSource} name={profile?.name} />,
      isInactive: isOfflineMode,
      onPress: withOfflineGuard(() => profileAvatarSheetRef.current?.present()),
    },
    {
      label: translate('TEXT_CHANGE_PASSWORD'),
      iconName: 'key',
      isInactive: isOfflineMode,
      onPress: withOfflineGuard(() => changePasswordSheetRef.current?.present()),
    },
    {
      type: 'action',
      label: translate('TEXT_LOGOUT'),
      iconName: 'logout',
      isDanger: true,
      onPress: handleRequestLogoutPress,
    },
  ];

  // NOTE: Kept apart from Logout so Delete Account is not mistaken for sign-out.
  const accountOptions: Array<SettingsSectionOption> = [
    {
      label: translate('TEXT_PRIVACY_POLICY'),
      iconName: 'shieldTick',
      onPress: () => openLink(constants.privacyPolicyUrl),
    },
    {
      type: 'action',
      label: translate('TEXT_DELETE_ACCOUNT'),
      iconName: 'trashCan',
      isDanger: true,
      onPress: handleRequestDeleteAccountPress,
    },
  ];

  const handleRateAppPress = (): void => {
    storeReviewService.openStoreReview();
  };

  const feedbackOptions: Array<SettingsSectionOption> = [
    {
      label: translate('TEXT_REPORT_A_BUG'),
      iconName: 'message',
      isInactive: isOfflineMode,
      onPress: withOfflineGuard(() => contactSupportSheetRef.current?.present()),
    },
    { label: translate('TEXT_RATE_APP'), iconName: 'star', onPress: handleRateAppPress },
  ];

  const chatsOptions: Array<SettingsSectionOption> = [
    {
      label: translate('TEXT_ARCHIVED_CHATS'),
      iconName: 'archive',
      isInactive: isOfflineMode,
      onPress: handleArchivedChatsPress,
    },
    {
      type: 'action',
      label: translate('TEXT_EXPORT_ALL_CHATS'),
      isInactive: isOfflineMode,
      onPress: handleExportAllChatsPress,
    },
    {
      type: 'action',
      label: translate('TEXT_ARCHIVE_ALL'),
      isInactive: isOfflineMode,
      onPress: handleArchiveAllChatsPress,
    },
    {
      type: 'action',
      label: translate('TEXT_DELETE_ALL'),
      isDanger: true,
      isInactive: isOfflineMode,
      onPress: handleDeleteAllChatsPress,
    },
  ];

  const preferenceOptions: Array<SettingsSectionOption> = compact([
    isInterfaceEditable && {
      type: 'switch',
      label: translate('TEXT_ALWAYS_ON_WEB_SEARCH'),
      isEnabled: isWebSearchAlwaysOnEnabled,
      isInactive: isOfflineMode,
      onValueChange: createUiSettingToggleHandler('webSearch'),
    },
    {
      type: 'switch',
      label: translate('TEXT_HAPTIC_FEEDBACK'),
      isEnabled: isHapticFeedbackEnabled,
      onValueChange: appState$.setHapticFeedbackEnabled,
    },
    isInterfaceEditable && {
      type: 'switch',
      label: translate('TEXT_ENABLE_MESSAGE_QUEUE'),
      isEnabled: isMessageQueueEnabled,
      isInactive: isOfflineMode,
      onValueChange: createUiSettingToggleHandler('enableMessageQueue'),
    },
    isInterfaceEditable && {
      type: 'switch',
      label: translate('TEXT_CHAT_BUBBLE_UI'),
      isEnabled: isChatBubbleUIEnabled,
      isInactive: isOfflineMode,
      onValueChange: createUiSettingToggleHandler('chatBubble'),
    },
    isInterfaceEditable &&
      !isTemporaryChatEnforced() && {
        type: 'switch',
        label: translate('TEXT_TEMPORARY_CHAT_BY_DEFAULT'),
        isEnabled: isTemporaryChatByDefaultEnabled,
        isInactive: isOfflineMode,
        onValueChange: createUiSettingToggleHandler('temporaryChatByDefault'),
      },
    isInterfaceEditable && {
      type: 'switch',
      label: translate('TEXT_RENDER_MARKDOWN_IN_USER_MESSAGE'),
      isEnabled: isUserMessageMarkdownEnabled,
      isInactive: isOfflineMode,
      onValueChange: createUiSettingToggleHandler('renderMarkdownInUserMessages'),
    },
    {
      label: translate('TEXT_MARKDOWN_RENDERER'),
      value: markdownRendererOption && translate(markdownRendererOption.labelKey),
      onPress: () => markdownRendererSheetRef.current?.present(),
    },
  ]);

  return (
    <View className='pb-safe'>
      <View className='px-content-offset py-16 items-center justify-center'>
        <Avatar
          source={avatarSource}
          name={profile?.name}
          className='w-64 h-64'
          textClassName='text-h4-sm sm:text-h4'
        />
      </View>
      <SettingsSection title={translate('TEXT_SECTION_GENERAL')} options={generalOptions} />
      <SettingsSection title={translate('TEXT_SECTION_PROFILE')} options={profileOptions} />
      <SettingsSection title={translate('TEXT_SECTION_FEEDBACK')} options={feedbackOptions} />
      <View className='px-content-offset py-16'>
        <AppButton
          variant='outline'
          className='h-48 px-32 py-0'
          text={translate('TEXT_SUPPORT_THE_PROJECT')}
          iconName='coinsHand'
          isInactive={isOfflineMode}
          iconClassName={isOfflineMode ? 'color-text-tertiary' : 'color-text-primary'}
          onPress={withOfflineGuard(() => openSupportSheet())}
        />
      </View>
      <SettingsSection title={translate('TEXT_SECTION_CHATS')} options={chatsOptions} />
      <SettingsSection options={preferenceOptions} />
      <SettingsSection options={accountOptions} />
      <AppVersionFooter />
      <ProfileAvatarSheet
        ref={profileAvatarSheetRef}
        name={profile?.name}
        imageUrl={profile?.profileImageUrl} />
      <ProfileNameSheet
        ref={profileNameSheetRef}
        name={profile?.name}
        avatarUrl={profile?.profileImageUrl} />
      <ChangePasswordSheet ref={changePasswordSheetRef} />
      <FullScreenSearchModal
        ref={defaultModelModalRef}
        data={selectableModels}
        itemTextStyle={ltrTextStyle}
        selectedItemId={defaultModelId}
        onSelectItem={handleDefaultModelChange}
        searchPlaceholder={translate('DEFAULT_MODEL_MODAL.TEXT_SEARCH_MODEL')}
        areItemsInactive={isOfflineMode}
      />
      <DefaultSystemPromptSheet
        ref={defaultSystemPromptSheetRef}
        systemPrompt={settings?.ui.system}
        onConfirm={handleDefaultSystemPromptChange}
      />
      <ContactSupportSheet ref={contactSupportSheetRef} />
      <SelectionSheet
        ref={languageSheetRef}
        title={translate('LANGUAGE_SHEET.TEXT_TITLE')}
        items={languageItems}
        selectedValue={locale}
        onConfirm={handleLanguageChange}
      />
      <SelectionSheet
        ref={markdownRendererSheetRef}
        title={translate('MARKDOWN_RENDERER_SHEET.TEXT_TITLE')}
        items={markdownRendererItems}
        selectedValue={markdownRenderer}
        onConfirm={handleMarkdownRendererChange}
      />
    </View>
  );
}
