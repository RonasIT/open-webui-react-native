import { TipPurchaseStatus } from '../enums';

export interface TipPurchaseState {
  productId: string | null;
  isChecking: boolean;
  paidRevision: number;
  pendingProductIds: Array<string>;
  notice: { status: TipPurchaseStatus } | null;
}
