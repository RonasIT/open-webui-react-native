import { BottomSheetModal } from '@gorhom/bottom-sheet';
import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { ForwardedRef, ReactElement, useImperativeHandle, useRef, useState } from 'react';
import {
  AppBottomSheet,
  AppBottomSheetKeyboardAwareScrollView,
  AppBottomSheetPropsType,
  AppButton,
  AppSpinner,
  AppText,
  Icon,
  SheetHeader,
  View,
} from '@open-webui-react-native/mobile/shared/ui/ui-kit';
import { inAppPurchaseService, TipProduct } from '@open-webui-react-native/shared/data-access/in-app-purchase-service';
import { ToastService } from '@open-webui-react-native/shared/utils/toast-service';
import { TipButton } from './components';
import { tipProductPresentation, tipProductsCount } from './config';

export type SupportProjectSheetMethods = {
  present: () => void;
};

export type SupportProjectSheetRef = ForwardedRef<SupportProjectSheetMethods>;

export type SupportProjectSheetProps = Partial<Omit<AppBottomSheetPropsType, 'ref'>> & {
  ref?: SupportProjectSheetRef;
};

export function SupportProjectSheet({ ref, ...props }: SupportProjectSheetProps): ReactElement {
  const translate = useTranslation('APP.SETTINGS_SCREEN.SUPPORT_PROJECT_SHEET');

  const sheetRef = useRef<BottomSheetModal>(null);

  const [tipProducts, setTipProducts] = useState<Array<TipProduct> | null>(null);
  const [isLoadingTips, setIsLoadingTips] = useState<boolean>(false);
  const [isLoadError, setIsLoadError] = useState<boolean>(false);
  const [purchasingTipId, setPurchasingTipId] = useState<string | null>(null);

  const closeSheet = (): void => sheetRef.current?.close();

  const openSheet = (): void => sheetRef.current?.present();

  const loadTipProducts = async (): Promise<void> => {
    setIsLoadingTips(true);
    setIsLoadError(false);

    try {
      const products = await inAppPurchaseService.fetchTipProducts();

      if (products.length !== tipProductsCount) {
        setTipProducts(null);
        setIsLoadError(true);
      } else {
        setTipProducts(products);
      }
    } catch {
      setTipProducts(null);
      setIsLoadError(true);
    } finally {
      setIsLoadingTips(false);
    }
  };

  const handleOpen = (): void => {
    loadTipProducts();
  };

  const handleDismiss = (): void => {
    setTipProducts(null);
    setIsLoadingTips(false);
    setIsLoadError(false);
    setPurchasingTipId(null);
    inAppPurchaseService.disconnect();
  };

  const handleTipPress = async (productId: string): Promise<void> => {
    if (purchasingTipId) {
      return;
    }

    setPurchasingTipId(productId);

    try {
      const isPurchased = await inAppPurchaseService.buyTip(productId);

      if (isPurchased) {
        closeSheet();
        ToastService.showSuccess(translate('TEXT_THANK_YOU_FOR_SUPPORT'));
      }
    } catch {
      ToastService.showError();
    } finally {
      setPurchasingTipId(null);
    }
  };

  const handleTryAgainPress = (): void => {
    loadTipProducts();
  };

  useImperativeHandle(
    ref,
    () => ({
      present: openSheet,
    }),
    [],
  );

  const renderTipButton = (product: TipProduct): ReactElement => {
    const presentation = tipProductPresentation[product.kind];

    return (
      <TipButton
        key={product.id}
        label={translate(presentation.labelKey)}
        description={translate(presentation.descriptionKey)}
        displayPrice={product.displayPrice}
        isDisabled={purchasingTipId !== null}
        isPurchasing={purchasingTipId === product.id}
        onPress={() => handleTipPress(product.id)}
      />
    );
  };

  const renderTipProducts = (): ReactElement => {
    if (isLoadError) {
      return (
        <View className='gap-12'>
          <AppText>{translate('TEXT_LOAD_ERROR')}</AppText>
          <AppButton text={translate('BUTTON_TRY_AGAIN')} onPress={handleTryAgainPress} />
        </View>
      );
    }

    if (isLoadingTips || !tipProducts) {
      return (
        <View className='items-center py-24'>
          <AppSpinner />
        </View>
      );
    }

    return <View className='gap-12'>{tipProducts.map(renderTipButton)}</View>;
  };

  return (
    <AppBottomSheet
      {...props}
      isModal={true}
      ref={sheetRef}
      isScrollable
      snapPoints={['100%']}
      onOpen={handleOpen}
      onDismiss={handleDismiss}
      content={
        <View className='flex-1 bg-background-primary'>
          <SheetHeader title={translate('TEXT_TITLE')} onGoBack={closeSheet} />
          <AppBottomSheetKeyboardAwareScrollView>
            <View className='gap-24 pb-24'>
              <View className='items-center gap-24'>
                <View className='w-120 h-120 items-center justify-center rounded-full bg-background-secondary'>
                  <Icon
                    name='coinsHand'
                    width={60}
                    height={60} />
                </View>
                <AppText>{translate('TEXT_THANK_YOU')}</AppText>
              </View>
              <View className='gap-12'>
                <AppText className='text-sm-sm sm:text-sm'>{translate('TEXT_SELECT_TIP')}</AppText>
                {renderTipProducts()}
              </View>
              <AppButton
                variant='ghost'
                text={translate('BUTTON_NOT_THIS_TIME')}
                onPress={closeSheet} />
            </View>
          </AppBottomSheetKeyboardAwareScrollView>
        </View>
      }
    />
  );
}
