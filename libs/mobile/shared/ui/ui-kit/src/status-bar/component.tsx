import { ReactElement } from 'react';
import { StatusBar as RNStatusBar, StatusBarProps } from 'react-native';

const StatusBar = (props: StatusBarProps): ReactElement => <RNStatusBar {...props} />;

StatusBar.displayName = 'StatusBar';
export { StatusBar };
