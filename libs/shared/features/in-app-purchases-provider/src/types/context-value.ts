import { Purchase, PurchaseFlow } from 'expo-iap';
import { TipProduct } from './tip-product';

export interface InAppPurchasesContextValue {
  tipProducts: Array<TipProduct>;
  fetchTipProducts: () => Promise<void>;
  purchaseTip: (productId: string) => Promise<void>;
  purchasingTipId: string | null;
  subscribeToPurchases: PurchaseFlow<Purchase>['subscribe'];
}
