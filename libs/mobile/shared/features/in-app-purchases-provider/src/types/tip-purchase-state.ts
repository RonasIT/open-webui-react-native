import { TipPurchaseStatus } from '../enums';

export interface TipPurchaseState {
  productId: string | null;
  isChecking: boolean;
  notice: { status: TipPurchaseStatus } | null;
}
