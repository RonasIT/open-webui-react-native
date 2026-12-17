import { ComponentProps, ReactElement } from 'react';
import { StatusBar as RNStatusBar } from 'react-native';

const StatusBar = (props: ComponentProps<typeof RNStatusBar>): ReactElement => <RNStatusBar {...props} />;

StatusBar.displayName = 'StatusBar';
export { StatusBar };
