import { BottomSheetModal } from '@gorhom/bottom-sheet';
import { useSelector } from '@legendapp/state/react';
import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { ReactElement, useEffect, useRef, useState } from 'react';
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
import { authState$ } from '@open-webui-react-native/shared/data-access/auth';
import {
  useInAppPurchasesContext,
  TipProduct,
} from '@open-webui-react-native/shared/features/in-app-purchases-provider';
import { TipButton } from './components';
import { tipProductPresentation, tipProductsCount } from './config';
import { TipProductsStatus } from './enums';
import { supportProjectSheetState$ } from './state';
import { TipProductsState } from './types';

export function SupportProjectSheet(): ReactElement {
  const { fetchTipProducts, purchaseTip, purchasingTipId, pendingTipIds } = useInAppPurchasesContext();
  const translate = useTranslation('APP.SETTINGS_SCREEN.SUPPORT_PROJECT_SHEET');
  const isAuthenticated = useSelector(authState$.isAuthenticated);
  const isOpen = useSelector(supportProjectSheetState$.isOpen);

  const sheetRef = useRef<BottomSheetModal>(null);
  const tipProductsLoadGenerationRef = useRef<number>(0);

  const [tipProductsState, setTipProductsState] = useState<TipProductsState>({ status: TipProductsStatus.IDLE });

  const isLoadingTipProducts =
    tipProductsState.status === TipProductsStatus.IDLE || tipProductsState.status === TipProductsStatus.LOADING;

  const closeSheet = (): void => {
    supportProjectSheetState$.isOpen.set(false);
  };

  const loadTipProducts = async (): Promise<void> => {
    const loadGeneration = ++tipProductsLoadGenerationRef.current;

    setTipProductsState({ status: TipProductsStatus.LOADING });

    try {
      const products = await fetchTipProducts();

      // NOTE: A load superseded by a dismiss or a newer load must not overwrite the newer state.
      if (loadGeneration !== tipProductsLoadGenerationRef.current) {
        return;
      }

      setTipProductsState(
        products.length === tipProductsCount
          ? { status: TipProductsStatus.READY, products }
          : { status: TipProductsStatus.ERROR },
      );
    } catch {
      if (loadGeneration === tipProductsLoadGenerationRef.current) {
        setTipProductsState({ status: TipProductsStatus.ERROR });
      }
    }
  };

  const handleDismiss = (): void => {
    tipProductsLoadGenerationRef.current += 1;
    setTipProductsState({ status: TipProductsStatus.IDLE });
    closeSheet();
  };

  useEffect(() => {
    if (isOpen && isAuthenticated) {
      sheetRef.current?.present();
    } else {
      sheetRef.current?.close();
    }
  }, [isOpen, isAuthenticated]);

  const renderTipButton = (product: TipProduct): ReactElement => {
    const presentation = tipProductPresentation[product.kind];

    return (
      <TipButton
        key={product.id}
        label={translate(presentation.labelKey)}
        description={translate(
          pendingTipIds.includes(product.id) ? 'TEXT_PAYMENT_PENDING' : presentation.descriptionKey,
        )}
        displayPrice={product.displayPrice}
        isDisabled={purchasingTipId !== null || pendingTipIds.includes(product.id)}
        isPurchasing={purchasingTipId === product.id}
        onPress={() => purchaseTip(product.id)}
      />
    );
  };

  const renderTipProducts = (): ReactElement => {
    if (tipProductsState.status === TipProductsStatus.ERROR) {
      return (
        <View className='gap-12'>
          <AppText>{translate('TEXT_LOAD_ERROR')}</AppText>
          <AppButton text={translate('BUTTON_TRY_AGAIN')} onPress={() => loadTipProducts()} />
        </View>
      );
    }

    if (tipProductsState.status !== TipProductsStatus.READY) {
      return <AppSpinner />;
    }

    return (
      <View className='gap-12'>
        <AppText className='text-sm-sm sm:text-sm'>
          {translate('TEXT_SELECT_TIP')}
        </AppText>
        <View className='gap-12'>{tipProductsState.products.map(renderTipButton)}</View>
      </View>
    );
  };

  return (
    <AppBottomSheet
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
                onPress={closeSheet}
              />
            </View>
          </AppBottomSheetKeyboardAwareScrollView>
        </View>
      }
    />
  );
}
