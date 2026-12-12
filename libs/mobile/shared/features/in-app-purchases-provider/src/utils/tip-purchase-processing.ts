import * as Sentry from '@sentry/react-native';
import { Purchase, PurchaseConfirmation, PurchaseFlowStatus } from 'expo-iap';
import { appStorageService } from '@open-webui-react-native/shared/data-access/storage';
import { TipPurchaseStatus } from '../enums';

const verifiedTip: PurchaseConfirmation = { status: 'verified' };

export async function confirmTipPurchase(
  purchase: Purchase,
  { isConsumable }: { isConsumable: boolean },
): Promise<PurchaseConfirmation> {
  if (!isConsumable) {
    throw new Error('Unknown tip product');
  }

  if (purchase.purchaseState !== 'purchased') {
    return { status: 'verification_delayed', retryAfterMs: 30000 };
  }

  try {
    appStorageService.hasTipped.set(true);
  } catch {
    Sentry.captureException(new Error('Failed to save the paid tip flag'));

    // NOTE: The store confirmed payment. Leave it unfinished so recovery can retry the write before consumption.
    return verifiedTip;
  }

  return { status: 'entitled', alreadyGranted: false };
}

export function getTipPurchaseKey(purchase: Purchase): string | undefined {
  if (purchase.store === 'google') {
    return purchase.purchaseToken || purchase.id;
  }

  return 'appAccountToken' in purchase ? purchase.appAccountToken?.toLowerCase() : undefined;
}

export function getTipPurchaseStatus(status: PurchaseFlowStatus): TipPurchaseStatus {
  switch (status.status) {
    case verifiedTip.status:
      return TipPurchaseStatus.SUCCESS;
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
