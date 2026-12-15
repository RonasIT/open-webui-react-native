import { BottomSheetModal } from '@gorhom/bottom-sheet';
import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { ForwardedRef, ReactElement, useImperativeHandle, useRef } from 'react';
import { cn } from '@open-webui-react-native/mobile/shared/ui/styles';
import {
  AppBottomSheet,
  AppBottomSheetKeyboardAwareScrollView,
  AppButton,
  AppSpinner,
  AppText,
  Icon,
  SheetHeader,
  View,
} from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import { TipProductsStatus } from '../../enums';
import { TipProduct } from '../../types';
import { TipButton } from './components';
import { tipProductPresentation } from './config';

export type SupportProjectSheetMethods = {
  present: () => void;
  close: () => void;
  dismiss: () => void;
};

export type SupportProjectSheetRef = ForwardedRef<SupportProjectSheetMethods>;

interface SupportProjectSheetProps {
  ref?: SupportProjectSheetRef;
  purchasingProductId: string | null;
  tipProducts: Array<TipProduct>;
  tipProductsStatus: TipProductsStatus;
  onLoadTipProducts: () => Promise<void>;
  onPurchaseTip: (productId: string) => Promise<void>;
  onClose: () => void;
  onDismiss: () => void;
}

export function SupportProjectSheet({
  ref,
  purchasingProductId,
  tipProducts,
  tipProductsStatus,
  onLoadTipProducts,
  onPurchaseTip,
  onClose,
  onDismiss,
}: SupportProjectSheetProps): ReactElement {
  const translate = useTranslation('APP.SETTINGS_SCREEN.SUPPORT_PROJECT_SHEET');
  const sheetRef = useRef<BottomSheetModal>(null);

  useImperativeHandle(
    ref,
    () => ({
      present: () => sheetRef.current?.present(),
      close: () => sheetRef.current?.close(),
      dismiss: () => sheetRef.current?.dismiss(),
    }),
    [],
  );

  const isLoadingTipProducts = tipProductsStatus === TipProductsStatus.LOADING;

  const renderTipButton = (product: TipProduct): ReactElement => {
    const presentation = tipProductPresentation[product.kind];

    return (
      <TipButton
        key={product.id}
        label={translate(presentation.labelKey)}
        description={translate(presentation.descriptionKey)}
        displayPrice={product.displayPrice}
        isDisabled={purchasingProductId !== null}
        isPurchasing={purchasingProductId === product.id}
        onPress={() => onPurchaseTip(product.id)}
      />
    );
  };

  const renderTipProducts = (): ReactElement => {
    if (tipProductsStatus === TipProductsStatus.ERROR) {
      return (
        <View className='gap-12'>
          <AppText>{translate('TEXT_LOAD_ERROR')}</AppText>
          <AppButton text={translate('BUTTON_TRY_AGAIN')} onPress={() => onLoadTipProducts()} />
        </View>
      );
    }

    if (isLoadingTipProducts) {
      return <AppSpinner />;
    }

    return (
      <View className='gap-12'>
        <AppText className='text-sm-sm sm:text-sm'>{translate('TEXT_SELECT_TIP')}</AppText>
        <View className='gap-12'>{tipProducts.map(renderTipButton)}</View>
      </View>
    );
  };

  return (
    <AppBottomSheet
      isModal={true}
      ref={sheetRef}
      isScrollable
      snapPoints={['100%']}
      onDismiss={onDismiss}
      content={
        <View className='flex-1 bg-background-primary'>
          <SheetHeader
            title={
              <AppText className='font-medium' numberOfLines={1}>
                {translate('TEXT_TITLE')}
              </AppText>
            }
            accessoryLeft={<View className='h-44' />}
          />
          <AppBottomSheetKeyboardAwareScrollView className='flex-1' contentContainerClassName='grow pb-safe'>
            <View className='grow gap-24 py-12'>
              <View className={cn('items-center gap-24', !isLoadingTipProducts && 'grow')}>
                <View className='w-120 h-120 items-center justify-center rounded-full bg-background-secondary'>
                  <Icon
                    name='coinsHand'
                    width={60}
                    height={60} />
                </View>
                <AppText className='self-stretch'>{translate('TEXT_THANK_YOU')}</AppText>
              </View>
              <View className={cn('gap-12', isLoadingTipProducts && 'flex-1 items-center justify-center')}>
                {renderTipProducts()}
              </View>
              <AppButton
                variant='ghost'
                className='h-48 px-32 py-0'
                text={translate('BUTTON_NOT_THIS_TIME')}
                onPress={onClose}
              />
            </View>
          </AppBottomSheetKeyboardAwareScrollView>
        </View>
      }
    />
  );
}
