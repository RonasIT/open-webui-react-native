import { Purchase, PurchaseFlow, PurchaseFlowOutcome } from 'expo-iap';
import { TipProduct } from './tip-product';

export interface InAppPurchasesContextValue {
  fetchTipProducts: () => Promise<Array<TipProduct>>;
  purchaseTip: (productId: string) => Promise<PurchaseFlowOutcome<Purchase> | undefined>;
  purchasingTipId: string | null;
  subscribeToPurchases: PurchaseFlow<Purchase>['subscribe'];
}
