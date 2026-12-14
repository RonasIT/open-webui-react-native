export interface PendingTip {
  productId: string;
  key?: string;
  transactionId?: string | null;
  isRestored: boolean;
}
