import { ErrorCode, isUserCancelledError, Purchase, PurchaseFlowOutcome } from 'expo-iap';
import { tipPurchaseClockSkewMs } from '../config';
import { TipPurchaseStatus } from '../enums';
import { TipPurchaseAttempt, TipPurchaseListener } from '../types';

export class TipPurchaseCoordinator {
  private requestNumber = 0;
  private dispatchId: number | undefined;
  private activeRequest: TipPurchaseAttempt | undefined;
  private deferredRequests: Array<TipPurchaseAttempt> = [];
  private transactions = new Map<string, TipPurchaseAttempt | undefined>();
  private paidTransactions = new Set<string>();
  private listeners = new Set<TipPurchaseListener>();
  private waitingPaidListeners = new Set<TipPurchaseListener>();

  constructor(private readonly onPurchasingChange: (productId: string | null) => void) {}

  public subscribe(listener: TipPurchaseListener): () => void {
    const registration: TipPurchaseListener = (status) => listener(status);
    this.listeners.add(registration);

    return (): void => {
      this.listeners.delete(registration);
      this.waitingPaidListeners.delete(registration);

      for (const request of [this.activeRequest, ...this.deferredRequests, ...this.transactions.values()]) {
        request?.listeners.delete(registration);
      }
    };
  }

  public begin(productId: string): number | undefined {
    if (this.dispatchId !== undefined || this.activeRequest) {
      return;
    }

    const id = ++this.requestNumber;
    this.dispatchId = id;
    this.activeRequest = {
      id,
      productId,
      startedAt: Date.now(),
      listeners: new Set(this.listeners),
      hasReportedPending: false,
    };
    this.onPurchasingChange(productId);

    return id;
  }

  public finishDispatch(id: number): void {
    if (this.dispatchId === id) {
      this.dispatchId = undefined;
      this.flushPaid();
    }
  }

  public handleOutcome({ purchase, status }: PurchaseFlowOutcome<Purchase>): void {
    const key = `${purchase.store}:${purchase.store === 'google' ? purchase.purchaseToken || purchase.id : purchase.id}`;

    if (this.paidTransactions.has(key)) {
      return;
    }

    const request = this.transactions.has(key)
      ? this.transactions.get(key)
      : this.matches(this.activeRequest, purchase)
        ? this.activeRequest
        : this.deferredRequests.find((attempt) => this.matches(attempt, purchase));
    this.transactions.set(key, request);

    if (status.status === 'entitled') {
      this.paidTransactions.add(key);
    }

    if (!request) {
      return;
    }

    const wasActive = this.activeRequest?.id === request.id;

    if (status.status === 'entitled') {
      this.deferredRequests = this.deferredRequests.filter((attempt) => attempt.id !== request.id);
      request.listeners.forEach((listener) => this.waitingPaidListeners.add(listener));
    } else if (status.status === 'store_pending') {
      this.notifyPending(request);
    } else if (status.status === 'failed' && wasActive) {
      this.notify(request, TipPurchaseStatus.FAILED);
    } else {
      return;
    }

    if (wasActive) {
      this.activeRequest = undefined;
      this.onPurchasingChange(null);
    }
    this.flushPaid();
  }

  public handleError(error: unknown, requestId?: number): void {
    const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;
    const productId = typeof error === 'object' && error !== null && 'productId' in error ? error.productId : undefined;
    const request = this.activeRequest;

    if (
      code === ErrorCode.PurchaseInProgress ||
      !request ||
      (requestId !== undefined && request.id !== requestId) ||
      (typeof productId === 'string' && productId !== request.productId)
    ) {
      return;
    }

    this.activeRequest = undefined;
    this.onPurchasingChange(null);

    if (code === ErrorCode.DeferredPayment) {
      this.deferredRequests.push(request);
      this.notifyPending(request);
    } else if (!isUserCancelledError(error)) {
      this.notify(request, TipPurchaseStatus.FAILED);
    }
    this.flushPaid();
  }

  public dispose(): void {
    this.activeRequest = undefined;
    this.dispatchId = undefined;
    this.deferredRequests = [];
    this.transactions.clear();
    this.paidTransactions.clear();
    this.listeners.clear();
    this.waitingPaidListeners.clear();
  }

  private matches(request: TipPurchaseAttempt | undefined, purchase: Purchase): boolean {
    return request !== undefined && request.productId === purchase.productId &&
      purchase.transactionDate >= request.startedAt - tipPurchaseClockSkewMs;
  }

  private notifyPending(request: TipPurchaseAttempt): void {
    if (!request.hasReportedPending) {
      request.hasReportedPending = true;
      this.notify(request, TipPurchaseStatus.PENDING);
    }
  }

  private notify(request: TipPurchaseAttempt, status: TipPurchaseStatus): void {
    request.listeners.forEach((listener) => {
      if (this.listeners.has(listener)) {
        listener(status);
      }
    });
  }

  private flushPaid(): void {
    if (this.activeRequest || this.dispatchId !== undefined) {
      return;
    }

    const listeners = [...this.waitingPaidListeners];
    this.waitingPaidListeners.clear();
    listeners.forEach((listener) => {
      if (this.listeners.has(listener)) {
        listener(TipPurchaseStatus.PAID);
      }
    });
  }
}
