import { TipPurchaseStatus } from '../enums';

export interface TipPurchaseState {
  productId: string | null;
  isChecking: boolean;
  paidRevision: number;
  notice: { status: TipPurchaseStatus } | null;
}
