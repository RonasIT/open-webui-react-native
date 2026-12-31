import { colors } from '@open-webui-react-native/mobile/shared/ui/styles';
import { ShellTheme } from './types';

export const shellThemes: Record<'light' | 'dark', ShellTheme> = {
  light: {
    background: colors.backgroundPrimary,
    foreground: colors.textPrimary,
    cursor: colors.textPrimary,
    cursorAccent: colors.backgroundPrimary,
    selectionBackground: colors.brandPrimaryTransparent,
  },
  dark: {
    background: colors.darkBackgroundPrimary,
    foreground: colors.darkTextPrimary,
    cursor: colors.darkTextPrimary,
    cursorAccent: colors.darkBackgroundPrimary,
    selectionBackground: colors.gray700,
  },
};
