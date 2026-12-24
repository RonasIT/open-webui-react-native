import { ReactNode } from 'react';
import { I18nManager } from 'react-native';
import { SvgProps } from 'react-native-svg';
import { withClassNameInterop, cn } from '@open-webui-react-native/mobile/shared/ui/styles';
import { Icons } from '../assets';
import { IconName } from './types';

export interface IconProps extends SvgProps {
  name: IconName;
  className?: string;
}

const mirroredIconNames: Array<IconName> = ['chevronLeft', 'chevronRight', 'logout', 'strokeLeft'];

function IconComponent({ name, style, ...props }: IconProps): ReactNode {
  const Component = name in Icons && Icons[name];
  const isMirrored = I18nManager.isRTL && mirroredIconNames.includes(name);

  return Component ? (
    <Component {...props} style={isMirrored ? [style, { transform: [{ scaleX: -1 }] }] : style} />
  ) : null;
}

withClassNameInterop(IconComponent, ['color', 'opacity']);

function Icon({ className, ...props }: IconProps): ReactNode {
  return <IconComponent className={cn('color-text-primary', className)} {...props} />;
}

export { Icon };
