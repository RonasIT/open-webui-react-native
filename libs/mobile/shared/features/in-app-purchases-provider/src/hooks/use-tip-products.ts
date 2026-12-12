import { fetchProducts } from 'expo-iap';
import { useRef, useState } from 'react';
import { configuredTipProducts, tipProductIds, tipProductsCount } from '../config';
import { TipProductsStatus } from '../enums';
import { TipProduct } from '../types';

interface TipProducts {
  tipProducts: Array<TipProduct>;
  tipProductsStatus: TipProductsStatus;
  loadTipProducts: () => Promise<void>;
}

export function useTipProducts(isConnected: boolean, reconnect: () => Promise<boolean>): TipProducts {
  const [tipProducts, setTipProducts] = useState<Array<TipProduct>>([]);
  const [tipProductsStatus, setTipProductsStatus] = useState(TipProductsStatus.IDLE);
  const isLoadingRef = useRef(false);

  const loadTipProducts = async (): Promise<void> => {
    if (isLoadingRef.current) {
      return;
    }

    isLoadingRef.current = true;
    setTipProductsStatus(TipProductsStatus.LOADING);

    try {
      if (!isConnected && !(await reconnect())) {
        throw new Error('Store connection failed');
      }

      const products = await fetchProducts({ skus: tipProductIds, type: 'in-app' });
      const tips = configuredTipProducts.flatMap(({ id, kind }) => {
        const product = products?.find((item) => item.id === id);

        return product?.displayPrice ? [{ id, kind, displayPrice: product.displayPrice }] : [];
      });

      setTipProducts(tips);
      setTipProductsStatus(tips.length === tipProductsCount ? TipProductsStatus.READY : TipProductsStatus.ERROR);
    } catch {
      setTipProductsStatus(TipProductsStatus.ERROR);
    } finally {
      isLoadingRef.current = false;
    }
  };

  return { tipProducts, tipProductsStatus, loadTipProducts };
}
