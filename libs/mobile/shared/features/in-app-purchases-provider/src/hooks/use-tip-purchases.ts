import { randomUUID } from 'expo-crypto';
import {
  createPurchaseFlow,
  describePurchaseFlowStatus,
  ErrorCode,
  isUserCancelledError,
  Purchase,
  PurchaseFlow,
  purchaseUpdatedListener,
  useIAP,
} from 'expo-iap';
import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { storeClockSkewMs, tipProductIds } from '../config';
import { TipPurchaseStatus } from '../enums';
import { confirmTipPurchase, getTipPurchaseStatus } from '../utils';
import { usePurchaseRecovery } from './use-purchase-recovery';

interface TipPurchases {
  purchasingProductId: string | null;
  reconnect: () => Promise<boolean>;
  purchaseTip: (productId: string) => Promise<void>;
  resetPurchaseFeedback: () => void;
}

interface PendingTip {
  productId: string;
  key?: string;
  transactionId?: string | null;
  isRestored: boolean;
}

interface TipRequest {
  productId: string;
  requestKey: string;
  startedAt: number;
  isDismissed: boolean;
  isRecovering?: boolean;
  deliveryIds: Set<string>;
  hasRecoveredTip: boolean;
}

function getTransactionId(purchase: Purchase): string | null | undefined {
  return purchase.store === 'google' ? purchase.purchaseToken : purchase.id;
}

function getRequestKey(purchase: Purchase): string | undefined {
  if ('obfuscatedAccountIdAndroid' in purchase) {
    return purchase.obfuscatedAccountIdAndroid?.toLowerCase();
  }

  return 'appAccountToken' in purchase ? purchase.appAccountToken?.toLowerCase() : undefined;
}

function matchesPending(pending: PendingTip | null, purchase: Purchase): boolean {
  if (pending?.productId !== purchase.productId) {
    return false;
  }

  const key = getRequestKey(purchase);

  // NOTE: A missing request key can fall back to the transaction, a conflicting key cannot.
  return key && pending.key
    ? key === pending.key
    : Boolean(pending.transactionId) && pending.transactionId === getTransactionId(purchase);
}

export function useTipPurchases(onResult: (status: TipPurchaseStatus) => void): TipPurchases {
  const [flow, setFlow] = useState<PurchaseFlow<Purchase>>();
  const [purchasingProductId, setPurchasingProductId] = useState<string | null>(null);
  const requestRef = useRef<TipRequest | null>(null);
  const pendingRef = useRef<PendingTip | null>(null);
  // NOTE: Only the last pending tip shows feedback, but any earlier one can still be approved.
  const pendingTransactionIds = useRef(new Set<string>());
  const paidTips = useRef(new Map<string, { requestKey?: string; isFinished: boolean }>());

  function resetPurchaseFeedback(): void {
    pendingRef.current = null;

    if (requestRef.current) {
      requestRef.current.isDismissed = true;
    }
  }

  function complete(status?: TipPurchaseStatus, purchase?: Purchase): void {
    const request = requestRef.current;
    requestRef.current = null;
    setPurchasingProductId(null);

    if (request && !request.isDismissed && status) {
      if (status === TipPurchaseStatus.PENDING) {
        pendingRef.current = {
          productId: request.productId,
          key: purchase ? getRequestKey(purchase) : request.requestKey,
          transactionId: purchase && getTransactionId(purchase),
          isRestored: Boolean(request.isRecovering),
        };
      }

      onResult(status);
    }
  }

  async function recoverOwnedTip(request: TipRequest): Promise<void> {
    request.isRecovering = true;

    try {
      const outcomes = await flow?.recoverPurchases();

      if (requestRef.current !== request) {
        return;
      }

      const owned = outcomes?.find(({ purchase }) => purchase.productId === request.productId);
      const status = owned?.status;

      if (status?.status === 'entitled' && !status.finishError) {
        complete(TipPurchaseStatus.RESTORED);
      } else if (status?.status === 'store_pending' || status?.status === 'verification_delayed') {
        complete(TipPurchaseStatus.PENDING, owned?.purchase);
      } else {
        complete(TipPurchaseStatus.RECOVERY_FAILED);
      }
    } catch {
      if (requestRef.current === request) {
        complete(TipPurchaseStatus.RECOVERY_FAILED);
      }
    }
  }

  function handleError(error: unknown): void {
    const request = requestRef.current;

    if (!request || request.isRecovering) {
      return;
    }

    const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined;

    if (code === ErrorCode.AlreadyOwned) {
      // NOTE: Foreground recovery can finish this tip before Play reports AlreadyOwned.
      // The SDK omits finished purchases from the next recovery pass.
      if (request.hasRecoveredTip) {
        complete(TipPurchaseStatus.RESTORED);
      } else {
        void recoverOwnedTip(request);
      }

      return;
    }

    if (isUserCancelledError(error) || code === ErrorCode.PurchaseInProgress) {
      complete();

      return;
    }

    complete(code === ErrorCode.DeferredPayment ? TipPurchaseStatus.PENDING : TipPurchaseStatus.FAILED);
  }

  const { connected, reconnect, requestPurchase } = useIAP({
    purchaseFlow: flow,
    onPurchaseError(error) {
      const request = requestRef.current;

      // NOTE: StoreKit can broadcast unrelated verification errors without a SKU.
      // Play can report cancellation only through an untagged listener event.
      if (
        request &&
        error.code !== ErrorCode.PurchaseInProgress &&
        (error.productId === request.productId || (Platform.OS === 'android' && !error.productId))
      ) {
        handleError(error);
      }
    },
    onPurchaseFlowOutcome({ purchase, status }) {
      const request = requestRef.current;
      const pending = pendingRef.current;
      const key = getRequestKey(purchase);
      const isSameProduct = request?.productId === purchase.productId;
      const isPending = matchesPending(pending, purchase);
      const transactionId = getTransactionId(purchase);
      const previous = paidTips.current.get(purchase.id);
      const isLive = isSameProduct && request.deliveryIds.has(purchase.id);

      // NOTE: A keyless transaction may arrive through recovery first. Only the live
      // delivery can confirm the tap, and a replay must never move to a later request.
      const canMatchWithoutKey =
        isSameProduct &&
        !key &&
        !isPending &&
        !(transactionId && pendingTransactionIds.current.has(transactionId)) &&
        !request.isRecovering &&
        (previous
          ? previous.requestKey === request.requestKey
          : !purchase.transactionDate || purchase.transactionDate >= request.startedAt - storeClockSkewMs);
      const isCurrent = isSameProduct && (key === request.requestKey || (isLive && canMatchWithoutKey));

      if (previous?.isFinished && !isCurrent) {
        return;
      }

      const isPaid = status.status === 'entitled';
      const hasFinishError = isPaid && Boolean(status.finishError);

      if (isPaid) {
        paidTips.current.set(purchase.id, {
          requestKey: canMatchWithoutKey ? request.requestKey : key,
          isFinished: !hasFinishError,
        });
      }

      if (
        !isSameProduct &&
        !isPending &&
        status.status === 'invalid' &&
        !describePurchaseFlowStatus(status).offerPurchase
      ) {
        return;
      }

      const result = getTipPurchaseStatus(status);

      if (transactionId) {
        if (result === TipPurchaseStatus.PENDING) {
          pendingTransactionIds.current.add(transactionId);
        } else {
          pendingTransactionIds.current.delete(transactionId);
        }
      }

      if (isPending && result !== TipPurchaseStatus.PENDING) {
        pendingRef.current = null;
        onResult(pending?.isRestored && hasFinishError ? TipPurchaseStatus.RECOVERY_FAILED : result);
      }

      if (!isSameProduct) {
        return;
      }

      if (isCurrent) {
        complete(result, purchase);

        return;
      }

      if (purchase.store !== 'google') {
        return;
      }

      if (result === TipPurchaseStatus.SUCCESS && !hasFinishError) {
        request.hasRecoveredTip = true;

        if (request.isRecovering) {
          complete(TipPurchaseStatus.RESTORED);
        }
      } else if (isLive && !request.isRecovering && result === TipPurchaseStatus.PENDING) {
        // NOTE: Play can redeliver the pending tip instead of opening a new sheet.
        request.isRecovering = true;
        complete(result, purchase);
      }
    },
  });

  usePurchaseRecovery(flow, connected, reconnect);

  async function purchaseTip(productId: string): Promise<void> {
    if (!flow || requestRef.current || !tipProductIds.includes(productId)) {
      return;
    }

    const request: TipRequest = {
      productId,
      requestKey: randomUUID().toLowerCase(),
      startedAt: Date.now(),
      isDismissed: false,
      deliveryIds: new Set(),
      hasRecoveredTip: false,
    };
    pendingRef.current = null;
    requestRef.current = request;
    setPurchasingProductId(productId);

    try {
      await requestPurchase({
        type: 'in-app',
        request: {
          apple: { sku: productId, appAccountToken: request.requestKey },
          google: { skus: [productId], obfuscatedAccountId: request.requestKey },
        },
      });
    } catch (error) {
      if (requestRef.current === request) {
        handleError(error);
      }
    }
  }

  useEffect(() => {
    const purchases = createPurchaseFlow({
      isConsumable: (id) => tipProductIds.includes(id),
      confirmWithBackend: confirmTipPurchase,
      // NOTE: Only a live delivery can answer a retry. Recovery also publishes the same SKU.
      listenForPurchases: (deliver) =>
        purchaseUpdatedListener(
          (purchase) => {
            const request = requestRef.current;

            if (request?.productId === purchase.productId) {
              request.deliveryIds.add(purchase.id);
            }

            deliver(purchase);
          },
          { dedupeTransactionIOS: false },
        ),
    });

    setFlow(purchases);

    return (): void => purchases.dispose();
  }, []);

  return { purchasingProductId, reconnect, purchaseTip, resetPurchaseFeedback };
}
