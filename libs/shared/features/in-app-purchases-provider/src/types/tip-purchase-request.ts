export interface TipPurchaseRequest {
  productId: string;
  startedAt: number;
  transactionId: string | null;
}
