import { ComponentType } from 'react';
import { ElicitationMode } from '@open-webui-react-native/shared/data-access/websocket';
import { FormContent } from './components/form-content';
import { UrlContent } from './components/url-content';
import { ElicitationContentProps } from './types';

export const elicitationContentByMode: Record<ElicitationMode, ComponentType<ElicitationContentProps>> = {
  [ElicitationMode.FORM]: FormContent,
  [ElicitationMode.URL]: UrlContent,
};
