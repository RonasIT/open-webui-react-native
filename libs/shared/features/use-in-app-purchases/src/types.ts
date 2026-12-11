import { TipProductKind } from './enums';

export interface ConfiguredTipProduct {
  id: string;
  kind: TipProductKind;
}

export interface TipProduct extends ConfiguredTipProduct {
  displayPrice: string;
}

export interface InAppPurchasesUsage {
  fetchTipProducts: () => Promise<Array<TipProduct>>;
  purchaseTip: (productId: string) => Promise<void>;
}
