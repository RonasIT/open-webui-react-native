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

type TipProductsState =
  { status: 'idle' } | { status: 'loading' } | { status: 'error' } | { status: 'ready'; products: Array<TipProduct> };

export function SupportProjectSheet({ ref, ...props }: SupportProjectSheetProps): ReactElement {
  const translate = useTranslation('APP.SETTINGS_SCREEN.SUPPORT_PROJECT_SHEET');

  const sheetRef = useRef<BottomSheetModal>(null);
  const tipProductsLoadGenerationRef = useRef<number>(0);

  const [tipProductsState, setTipProductsState] = useState<TipProductsState>({ status: 'idle' });
  const [purchasingTipId, setPurchasingTipId] = useState<string | null>(null);

  const closeSheet = (): void => sheetRef.current?.close();

  const openSheet = (): void => sheetRef.current?.present();

  const loadTipProducts = async (): Promise<void> => {
    const loadGeneration = ++tipProductsLoadGenerationRef.current;

    setTipProductsState({ status: 'loading' });

    try {
      const products = await inAppPurchaseService.fetchTipProducts();

      // NOTE: A load superseded by a dismiss or a newer load must not overwrite the newer state.
      if (loadGeneration !== tipProductsLoadGenerationRef.current) {
        return;
      }

      setTipProductsState(products.length === tipProductsCount ? { status: 'ready', products } : { status: 'error' });
    } catch {
      if (loadGeneration === tipProductsLoadGenerationRef.current) {
        setTipProductsState({ status: 'error' });
      }
    }
  };

  const handleDismiss = (): void => {
    tipProductsLoadGenerationRef.current += 1;
    setTipProductsState({ status: 'idle' });
    setPurchasingTipId(null);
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
    if (tipProductsState.status === 'error') {
      return (
        <View className='gap-12'>
          <AppText>{translate('TEXT_LOAD_ERROR')}</AppText>
          <AppButton text={translate('BUTTON_TRY_AGAIN')} onPress={() => loadTipProducts()} />
        </View>
      );
    }

    if (tipProductsState.status !== 'ready') {
      return (
        <View className='items-center py-24'>
          <AppSpinner />
        </View>
      );
    }

    return <View className='gap-12'>{tipProductsState.products.map(renderTipButton)}</View>;
  };

  return (
    <AppBottomSheet
      {...props}
      isModal={true}
      ref={sheetRef}
      isScrollable
      snapPoints={['100%']}
      onOpen={() => loadTipProducts()}
      onDismiss={handleDismiss}
      content={
        <View className='flex-1 bg-background-primary'>
          <SheetHeader
            title={
              <AppText className='font-medium tracking-header' numberOfLines={1}>
                {translate('TEXT_TITLE')}
              </AppText>
            }
            accessoryLeft={<View className='h-44' />}
          />
          <AppBottomSheetKeyboardAwareScrollView contentContainerClassName='grow pb-safe'>
            <View className='grow gap-24 py-12'>
              <View className='grow items-center gap-24'>
                <View className='w-120 h-120 items-center justify-center rounded-full bg-background-secondary'>
                  <Icon
                    name='coinsHand'
                    width={60}
                    height={60} />
                </View>
                <AppText className='self-stretch'>{translate('TEXT_THANK_YOU')}</AppText>
              </View>
              <View className='gap-12'>
                <AppText className='text-sm-sm sm:text-sm leading-small sm:leading-small tracking-small'>
                  {translate('TEXT_SELECT_TIP')}
                </AppText>
                {renderTipProducts()}
              </View>
              <AppButton
                variant='ghost'
                className='h-48 px-32 py-0'
                textClassName='tracking-button'
                text={translate('BUTTON_NOT_THIS_TIME')}
                onPress={closeSheet} />
            </View>
          </AppBottomSheetKeyboardAwareScrollView>
        </View>
      }
    />
  );
}
