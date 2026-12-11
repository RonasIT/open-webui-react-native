import { TipProduct } from './tip-product';
import { TipPurchaseListener } from './tip-purchase-listener';

export interface InAppPurchasesContextValue {
  fetchTipProducts: () => Promise<Array<TipProduct>>;
  purchaseTip: (productId: string) => Promise<void>;
  purchasingTipId: string | null;
  subscribeToTips: (listener: TipPurchaseListener) => () => void;
}
