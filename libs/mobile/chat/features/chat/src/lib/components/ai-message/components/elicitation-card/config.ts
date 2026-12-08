import { ComponentType } from 'react';
import { ElicitationMode } from '@open-webui-react-native/shared/data-access/websocket';
import { CardLayout } from './components/card-layout';
import { FormCard } from './components/form-card';
import { ElicitationCardContentProps } from './types';

export const elicitationCardByMode: Record<ElicitationMode, ComponentType<ElicitationCardContentProps>> = {
  [ElicitationMode.FORM]: FormCard,
  // NOTE: Without a link row this card can only be declined or cancelled, which still answers the question.
  [ElicitationMode.URL]: CardLayout,
};
