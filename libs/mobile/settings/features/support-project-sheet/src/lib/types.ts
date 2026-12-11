import { TipProduct } from '@open-webui-react-native/shared/features/in-app-purchases-provider';
import { TipProductsStatus } from './enums';

export type TipProductsState =
  | { status: TipProductsStatus.IDLE | TipProductsStatus.LOADING | TipProductsStatus.ERROR }
  | { status: TipProductsStatus.READY; products: Array<TipProduct> };
