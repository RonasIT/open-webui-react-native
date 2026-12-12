import { TipPurchaseStatus } from '../enums';
import { TipPurchaseAttempt } from '../types';
import type { Purchase, PurchaseConfirmation, PurchaseFlowOutcome } from 'expo-iap';

export function createConfirmTipPurchase(
  tipProductIds: ReadonlyArray<string>,
  markTipAsPaid: () => void,
): (purchase: Purchase) => Promise<PurchaseConfirmation> {
  return async (purchase: Purchase): Promise<PurchaseConfirmation> => {
    if (!tipProductIds.includes(purchase.productId)) {
      throw new Error('Unknown tip product');
    }

    if (purchase.purchaseState === 'pending') {
      return { status: 'store_pending' };
    }

    if (purchase.purchaseState !== 'purchased') {
      return { status: 'verification_delayed', retryAfterMs: 30000 };
    }

    markTipAsPaid();

    return { status: 'entitled', alreadyGranted: false };
  };
}

export function resolveTipPurchaseResult(
  attempt: TipPurchaseAttempt,
  outcome: PurchaseFlowOutcome<Purchase>,
): TipPurchaseStatus | null {
  const { purchase, status } = outcome;

  if (purchase.productId !== attempt.productId || purchase.transactionDate < attempt.startedAt) {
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
