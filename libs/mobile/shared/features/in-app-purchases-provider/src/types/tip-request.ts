export interface TipRequest {
  productId: string;
  requestKey: string;
  startedAt: number;
  isDismissed: boolean;
  isRecovering?: boolean;
  deliveryIds: Set<string>;
  hasRecoveredTip: boolean;
}
