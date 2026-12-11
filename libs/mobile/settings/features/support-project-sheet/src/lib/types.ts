import { InAppPurchasesUsage, TipProduct } from '@open-webui-react-native/shared/features/use-in-app-purchases';
import { TipProductsStatus } from './enums';

export type SupportProjectSheetProps = InAppPurchasesUsage;

export type TipProductsState =
  | { status: TipProductsStatus.IDLE | TipProductsStatus.LOADING | TipProductsStatus.ERROR }
  | { status: TipProductsStatus.READY; products: Array<TipProduct> };
