import { ComponentType } from 'react';
import { ScrollViewProps, StyleProp, ViewStyle } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

export type AppKeyboardAvoidingViewProps = ScrollViewProps & {
  contentContainerStyleKeyboardShown?: StyleProp<ViewStyle>;
  enabled?: boolean;
  bottomOffset?: number;
};

// TODO: Research how use nativewind here
export const AppKeyboardAvoidingView: ComponentType<AppKeyboardAvoidingViewProps> = ({ children, ...props }) => {
  const { contentContainerStyle, bottomOffset, ...restProps } = props;

  return (
    <KeyboardAwareScrollView
      keyboardShouldPersistTaps='handled'
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[{ flexGrow: 1 }, contentContainerStyle]}
      bottomOffset={bottomOffset}
      {...restProps}>
      {children}
    </KeyboardAwareScrollView>
  );
};
