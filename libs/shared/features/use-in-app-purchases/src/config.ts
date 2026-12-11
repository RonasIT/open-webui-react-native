import Constants from 'expo-constants';
import { TipProductKind } from './enums';
import { ConfiguredTipProduct } from './types';

// NOTE: The dev store app has separate product IDs; environment names alone do not identify the installed app.
const bundleId = Constants.expoConfig?.ios?.bundleIdentifier ?? Constants.expoConfig?.android?.package;
const prefix = bundleId?.endsWith('.dev') ? 'openmobileui.dev.' : 'openmobileui.';

export const configuredTipProducts: Array<ConfiguredTipProduct> = Object.values(TipProductKind).map((kind) => ({
  id: `${prefix}tip.${kind}`,
  kind,
}));
