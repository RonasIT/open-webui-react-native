import { TipPurchaseStatus } from '../enums';
import type { Purchase, PurchaseConfirmation, PurchaseFlowOutcome } from 'expo-iap';

export function createConfirmTipPurchase(
  tipProductIds: ReadonlyArray<string>,
  markTipAsPaid: () => void,
): (purchase: Purchase) => Promise<PurchaseConfirmation> {
  return async (purchase: Purchase): Promise<PurchaseConfirmation> => {
    if (!tipProductIds.includes(purchase.productId)) {
      throw new Error('Unknown tip product');
    }

    if (purchase.purchaseState !== 'purchased') {
      return { status: 'verification_delayed', retryAfterMs: 30000 };
    }

    markTipAsPaid();

    return { status: 'entitled', alreadyGranted: false };
  };
}

export function resolveTipPurchaseResult(
  purchasingProductId: string,
  outcome: PurchaseFlowOutcome<Purchase>,
): TipPurchaseStatus | null {
  const { purchase, status } = outcome;

  if (purchase.productId !== purchasingProductId) {
    return null;
  }

  if (status.status === 'entitled') {
    return TipPurchaseStatus.SUCCESS;
  }

  if (status.status === 'store_pending' || status.status === 'verification_delayed') {
    return TipPurchaseStatus.PENDING;
  }

  return TipPurchaseStatus.FAILED;
}
