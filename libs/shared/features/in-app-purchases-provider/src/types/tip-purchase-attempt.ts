import { TipPurchaseListener } from './tip-purchase-listener';

export interface TipPurchaseAttempt {
  id: number;
  productId: string;
  startedAt: number;
  listeners: Set<TipPurchaseListener>;
  hasReportedPending: boolean;
}
