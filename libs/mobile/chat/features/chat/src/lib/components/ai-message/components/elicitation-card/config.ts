import { ComponentType } from 'react';
import { ElicitationMode } from '@open-webui-react-native/shared/data-access/websocket';
import { FormCard } from './components/form-card';
import { UrlCard } from './components/url-card';
import { ElicitationCardContentProps } from './types';

export const elicitationCardByMode: Record<ElicitationMode, ComponentType<ElicitationCardContentProps>> = {
  [ElicitationMode.FORM]: FormCard,
  [ElicitationMode.URL]: UrlCard,
};
