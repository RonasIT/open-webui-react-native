import { BottomSheetModal } from '@gorhom/bottom-sheet';
import { useSelector } from '@legendapp/state/react';
import { useTranslation } from '@ronas-it/react-native-common-modules/i18n';
import { Purchase, PurchaseFlowOutcome } from 'expo-iap';
import { ReactElement, useEffect, useEffectEvent, useRef, useState } from 'react';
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
import { ToastService } from '@open-webui-react-native/shared/utils/toast-service';
import { TipButton } from './components';
import { tipProductPresentation, tipProductsCount } from './config';
import { TipProductsStatus } from './enums';
import { supportProjectSheetState$ } from './state';

export function SupportProjectSheet(): ReactElement {
  const { fetchTipProducts, purchaseTip, purchasingTipId, subscribeToPurchases } = useInAppPurchasesContext();
  const translate = useTranslation('APP.SETTINGS_SCREEN.SUPPORT_PROJECT_SHEET');
  const isAuthenticated = useSelector(authState$.isAuthenticated);
  const isOpen = useSelector(supportProjectSheetState$.isOpen);

  const sheetRef = useRef<BottomSheetModal>(null);
  const tipProductsLoadGenerationRef = useRef<number>(0);
  const pendingPurchaseIdRef = useRef<Purchase['id'] | null>(null);
  const confirmedPurchaseIdsRef = useRef<Set<Purchase['id']> | null>(null);

  const [tipProducts, setTipProducts] = useState<Array<TipProduct>>([]);
  const [tipProductsStatus, setTipProductsStatus] = useState(TipProductsStatus.IDLE);

  const isLoadingTipProducts =
    tipProductsStatus === TipProductsStatus.IDLE || tipProductsStatus === TipProductsStatus.LOADING;

  const closeSheet = (): void => {
    pendingPurchaseIdRef.current = null;
    confirmedPurchaseIdsRef.current = null;
    supportProjectSheetState$.isOpen.set(false);
  };

  const handleTipPurchased = (): void => {
    closeSheet();
    ToastService.showSuccess(translate('TEXT_THANK_YOU_FOR_SUPPORT'));
  };

  const handlePurchaseOutcome = useEffectEvent(({ purchase, status }: PurchaseFlowOutcome<Purchase>): void => {
    if (!supportProjectSheetState$.isOpen.peek() || status.status !== 'entitled') {
      return;
    }

    confirmedPurchaseIdsRef.current?.add(purchase.id);

    if (pendingPurchaseIdRef.current === purchase.id) {
      handleTipPurchased();
    }
  });

  const loadTipProducts = async (): Promise<void> => {
    const loadGeneration = ++tipProductsLoadGenerationRef.current;

    setTipProductsStatus(TipProductsStatus.LOADING);

    try {
      const products = await fetchTipProducts();

      // NOTE: A load superseded by a dismiss or a newer load must not overwrite the newer state.
      if (loadGeneration !== tipProductsLoadGenerationRef.current) {
        return;
      }

      setTipProducts(products);
      setTipProductsStatus(TipProductsStatus.READY);
    } catch {
      if (loadGeneration === tipProductsLoadGenerationRef.current) {
        setTipProductsStatus(TipProductsStatus.ERROR);
      }
    }
  };

  const handleDismiss = (): void => {
    tipProductsLoadGenerationRef.current += 1;
    setTipProducts([]);
    setTipProductsStatus(TipProductsStatus.IDLE);
    closeSheet();
  };

  const handleTipPress = async (productId: string): Promise<void> => {
    if (confirmedPurchaseIdsRef.current) {
      return;
    }

    pendingPurchaseIdRef.current = null;
    const confirmedPurchaseIds = new Set<Purchase['id']>();
    confirmedPurchaseIdsRef.current = confirmedPurchaseIds;
    const purchaseGeneration = tipProductsLoadGenerationRef.current;
    const outcome = await purchaseTip(productId);

    if (confirmedPurchaseIdsRef.current === confirmedPurchaseIds) {
      confirmedPurchaseIdsRef.current = null;
    }

    if (purchaseGeneration !== tipProductsLoadGenerationRef.current || !supportProjectSheetState$.isOpen.peek()) {
      return;
    }

    if (!outcome) {
      return;
    }

    if (outcome.status.status === 'entitled' || confirmedPurchaseIds.has(outcome.purchase.id)) {
      handleTipPurchased();
    } else if (outcome.status.status === 'store_pending') {
      pendingPurchaseIdRef.current = outcome.purchase.id;
      ToastService.show(translate('TEXT_PAYMENT_PENDING'));
    } else if (outcome.status.status === 'failed') {
      ToastService.showError();
    }
  };

  useEffect(() => {
    if (isOpen && isAuthenticated) {
      sheetRef.current?.present();
    } else {
      sheetRef.current?.close();
    }
  }, [isOpen, isAuthenticated]);

  useEffect(() => {
    if (isOpen) {
      return subscribeToPurchases(handlePurchaseOutcome);
    }
  }, [isOpen, subscribeToPurchases]);

  useEffect(() => (): void => {
    tipProductsLoadGenerationRef.current += 1;
    pendingPurchaseIdRef.current = null;
    confirmedPurchaseIdsRef.current = null;
    supportProjectSheetState$.isOpen.set(false);
  }, []);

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
    if (
      tipProductsStatus === TipProductsStatus.ERROR ||
      (tipProductsStatus === TipProductsStatus.READY && tipProducts.length !== tipProductsCount)
    ) {
      return (
        <View className='gap-12'>
          <AppText>{translate('TEXT_LOAD_ERROR')}</AppText>
          <AppButton text={translate('BUTTON_TRY_AGAIN')} onPress={() => loadTipProducts()} />
        </View>
      );
    }

    if (tipProductsStatus !== TipProductsStatus.READY) {
      return <AppSpinner />;
    }

    return (
      <View className='gap-12'>
        <AppText className='text-sm-sm sm:text-sm'>
          {translate('TEXT_SELECT_TIP')}
        </AppText>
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
