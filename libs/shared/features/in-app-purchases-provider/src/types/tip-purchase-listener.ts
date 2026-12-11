import { TipPurchaseStatus } from '../enums';

export type TipPurchaseListener = (status: TipPurchaseStatus) => void;
