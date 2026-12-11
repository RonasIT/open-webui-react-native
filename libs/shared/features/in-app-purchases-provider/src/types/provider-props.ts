import { PropsWithChildren } from 'react';

export type InAppPurchasesProviderProps = PropsWithChildren<{
  onTipPurchased: () => void;
}>;
