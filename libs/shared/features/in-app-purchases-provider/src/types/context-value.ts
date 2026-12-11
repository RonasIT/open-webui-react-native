import { Purchase, PurchaseFlow, PurchaseFlowStatus } from 'expo-iap';
import { TipProduct } from './tip-product';

export interface InAppPurchasesContextValue {
  tipProducts: Array<TipProduct>;
  fetchTipProducts: () => Promise<void>;
  purchaseTip: (productId: string) => Promise<PurchaseFlowStatus | undefined>;
  purchasingTipId: string | null;
  subscribeToPurchases: PurchaseFlow<Purchase>['subscribe'];
}
