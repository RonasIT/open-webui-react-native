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

// NOTE: Match expo-iap's purchase request clock tolerance when Play reports store time.
export const purchaseClockSkewMs = 10 * 60 * 1000;
