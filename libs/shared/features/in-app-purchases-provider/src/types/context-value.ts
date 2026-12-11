import { TipProduct } from './tip-product';
import { TipPurchaseState } from './tip-purchase-state';

export interface InAppPurchasesContextValue {
  fetchTipProducts: () => Promise<Array<TipProduct>>;
  purchaseTip: (productId: string) => Promise<void>;
  purchaseState: TipPurchaseState;
}
