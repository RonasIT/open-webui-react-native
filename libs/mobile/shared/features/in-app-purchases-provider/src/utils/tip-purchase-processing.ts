import { confirmOnDeviceIOS, Purchase, PurchaseConfirmation, PurchaseFlowStatus } from 'expo-iap';
import { appStorageService } from '@open-webui-react-native/shared/data-access/storage';
import { TipPurchaseStatus } from '../enums';
import { captureTipError } from './capture-tip-error';

// NOTE: The grant runs after the on-device verification and before the SDK finishes the
// consumable. Marking the tip there means a kill between payment and finishing still counts
// as tipped (tips are never restored by the store), while an unverified purchase does not.
const confirmAppleTip = confirmOnDeviceIOS({
  grant: async () => {
    appStorageService.hasTipped.set(true);
  },
});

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

  // NOTE: Same mark as the Apple grant above: after the token check, before finishing.
  appStorageService.hasTipped.set(true);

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
