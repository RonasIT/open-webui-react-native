import * as Sentry from '@sentry/react-native';
import { confirmOnDeviceIOS, Purchase, PurchaseConfirmation, PurchaseFlowStatus } from 'expo-iap';
import { TipPurchaseStatus } from '../enums';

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
    } catch {
      // NOTE: A failed StoreKit lookup leaves the transaction unfinished for recovery.
      Sentry.captureException(new Error('Failed to verify a StoreKit tip'));

      return { status: 'store_pending' };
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
      if (status.finishError) {
        Sentry.captureException(new Error('Failed to finish a paid tip'));
      }

      return TipPurchaseStatus.SUCCESS;
    case 'store_pending':
    case 'verification_delayed':
      return TipPurchaseStatus.PENDING;
    default:
      Sentry.captureException(new Error('Failed to process a tip'));

      return TipPurchaseStatus.FAILED;
  }
}
