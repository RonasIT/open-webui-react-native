import * as Sentry from '@sentry/react-native';
import { Purchase, PurchaseConfirmation, PurchaseFlowStatus } from 'expo-iap';
import { appStorageService } from '@open-webui-react-native/shared/data-access/storage';
import { TipPurchaseStatus } from '../enums';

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

  appStorageService.hasTipped.set(true);

  return { status: 'entitled', alreadyGranted: false };
}

export function getPlayPurchaseToken(purchase: Purchase): string {
  return purchase.purchaseToken || purchase.id;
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
