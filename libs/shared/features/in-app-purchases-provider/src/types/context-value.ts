import { TipProduct } from './tip-product';

export interface InAppPurchasesContextValue {
  fetchTipProducts: () => Promise<Array<TipProduct>>;
  purchaseTip: (productId: string) => Promise<void>;
  purchasingTipId: string | null;
  pendingTipIds: Array<string>;
}
