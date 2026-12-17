import { Purchase } from 'expo-iap';
import { PendingTip } from '../types';

export function getTransactionId(purchase: Purchase): string | null | undefined {
  return purchase.store === 'google' ? purchase.purchaseToken : purchase.id;
}

export function getRequestKey(purchase: Purchase): string | undefined {
  if ('obfuscatedAccountIdAndroid' in purchase) {
    return purchase.obfuscatedAccountIdAndroid?.toLowerCase();
  }

  return 'appAccountToken' in purchase ? purchase.appAccountToken?.toLowerCase() : undefined;
}

export function matchesPending(pending: PendingTip | null, purchase: Purchase): boolean {
  if (pending?.productId !== purchase.productId) {
    return false;
  }

  const key = getRequestKey(purchase);

  // NOTE: A missing request key can fall back to the transaction, a conflicting key cannot.
  return key && pending.key
    ? key === pending.key
    : Boolean(pending.transactionId) && pending.transactionId === getTransactionId(purchase);
}
