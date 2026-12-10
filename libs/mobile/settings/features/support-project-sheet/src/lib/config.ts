import { TipProductKind } from '@open-webui-react-native/shared/data-access/in-app-purchase-service';

export const tipProductsCount = Object.values(TipProductKind).length;

export const tipProductPresentation: Record<TipProductKind, { labelKey: string; descriptionKey: string }> = {
  [TipProductKind.SMALL]: {
    labelKey: 'TEXT_TIP_SMALL',
    descriptionKey: 'TEXT_TIP_SMALL_DESCRIPTION',
  },
  [TipProductKind.MEDIUM]: {
    labelKey: 'TEXT_TIP_MEDIUM',
    descriptionKey: 'TEXT_TIP_MEDIUM_DESCRIPTION',
  },
  [TipProductKind.LARGE]: {
    labelKey: 'TEXT_TIP_LARGE',
    descriptionKey: 'TEXT_TIP_LARGE_DESCRIPTION',
  },
};
