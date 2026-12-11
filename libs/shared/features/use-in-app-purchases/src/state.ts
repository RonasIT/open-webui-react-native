import { observable } from '@legendapp/state';

interface InAppPurchasesState {
  isSupportProjectSheetOpen: boolean;
  purchasingTipId: string | null;
}

export const inAppPurchasesState$ = observable<InAppPurchasesState>({
  isSupportProjectSheetOpen: false,
  purchasingTipId: null,
});
