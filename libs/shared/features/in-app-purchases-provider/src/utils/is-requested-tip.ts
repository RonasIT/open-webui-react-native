import { Purchase } from 'expo-iap';
import { purchaseRequestClockSkewMs } from '../config';
import { TipPurchaseRequest } from '../types';

export function isRequestedTip(purchase: Purchase, request: TipPurchaseRequest | null): request is TipPurchaseRequest {
  return (
    request !== null &&
    request.productId === purchase.productId &&
    (request.transactionId === purchase.id ||
      (request.transactionId === null &&
        purchase.transactionDate >= request.startedAt - purchaseRequestClockSkewMs))
  );
}
