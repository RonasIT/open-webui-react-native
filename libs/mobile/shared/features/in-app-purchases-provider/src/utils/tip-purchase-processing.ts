import { confirmOnDeviceIOS, Purchase, PurchaseConfirmation, PurchaseFlowStatus } from 'expo-iap';
import { TipPurchaseStatus } from '../enums';
import { captureTipError } from './capture-tip-error';

// NOTE: The SDK requires a grant for consumables; a tip credits nothing, so it stays a no-op.
const confirmAppleTip = confirmOnDeviceIOS({ grant: async () => undefined });

export async function confirmTipPurchase(
  purchase: Purchase,
  context: { isConsumable: boolean },
): Promise<PurchaseConfirmation> {
  if (!context.isConsumable) {
    throw new Error('Unknown tip product');
  }

  if (purchase.purchaseState !== 'purchased') {
    return { status: 'store_pending' };
  }

  if (purchase.store === 'apple') {
    try {
      return await confirmAppleTip(purchase, context);
    } catch (error) {
      // NOTE: A failed StoreKit lookup leaves the transaction unfinished for recovery. The person
      // has paid, so this is a delayed verification, not a payment still pending in the store.
      captureTipError('Failed to verify a StoreKit tip', error, purchase.purchaseToken);

      return { status: 'verification_delayed', retryAfterMs: 30_000 };
    }
  }

  if (purchase.store !== 'google' || !purchase.purchaseToken) {
    throw new Error('Missing Google Play purchase token');
  }

  return { status: 'entitled', alreadyGranted: false };
}

export function getTipPurchaseStatus(status: PurchaseFlowStatus): TipPurchaseStatus {
  switch (status.status) {
    case 'entitled':
      return TipPurchaseStatus.SUCCESS;
    case 'store_pending':
    case 'verification_delayed':
      return TipPurchaseStatus.PENDING;
    default:
      return TipPurchaseStatus.FAILED;
  }
}
