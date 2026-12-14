import { isFeaturePermitted } from './is-feature-permitted';

// NOTE: Covers every `ui` field the Settings screen saves (Open WebUI `InterfaceSettings`).
export const isInterfaceSettingsPermitted = (): boolean => isFeaturePermitted('settings', 'interface', true);

export const isSystemPromptSettingPermitted = (): boolean =>
  isFeaturePermitted('chat', 'controls', true) && isFeaturePermitted('chat', 'systemPrompt', true);
