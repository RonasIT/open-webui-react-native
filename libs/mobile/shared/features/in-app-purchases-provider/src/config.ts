import { appEnv } from '@open-webui-react-native/shared/utils/app-env';
import { TipProductKind } from './enums';
import { ConfiguredTipProduct } from './types';

const prefix = appEnv.select({
  development: 'openmobileui.dev.',
  default: 'openmobileui.',
});

export const configuredTipProducts: Array<ConfiguredTipProduct> = Object.values(TipProductKind).map((kind) => ({
  id: `${prefix}tip.${kind}`,
  kind,
}));

export const tipProductIds = configuredTipProducts.map(({ id }) => id);

// NOTE: Match expo-iap's request window when the phone clock is ahead of the store.
export const storeClockSkewMs = 10 * 60 * 1000;
