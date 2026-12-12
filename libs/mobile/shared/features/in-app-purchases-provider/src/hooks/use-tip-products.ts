import { fetchProducts } from 'expo-iap';
import { useCallback, useRef, useState } from 'react';
import { configuredTipProducts, tipProductIds } from '../config';
import { TipProductsStatus } from '../enums';
import { TipProduct } from '../types';

interface TipProducts {
  tipProducts: Array<TipProduct>;
  tipProductsStatus: TipProductsStatus;
  loadTipProducts: () => Promise<void>;
  resetTipProducts: () => void;
}

export function useTipProducts(isConnected: boolean, reconnect: () => Promise<boolean>): TipProducts {
  const [tipProducts, setTipProducts] = useState<Array<TipProduct>>([]);
  const [tipProductsStatus, setTipProductsStatus] = useState(TipProductsStatus.LOADING);
  const requestIdRef = useRef(0);

  const resetTipProducts = (): void => {
    requestIdRef.current++;
    setTipProducts([]);
    setTipProductsStatus(TipProductsStatus.LOADING);
  };

  const loadTipProducts = useCallback(async (): Promise<void> => {
    const requestId = ++requestIdRef.current;
    let tips: Array<TipProduct>;

    setTipProductsStatus(TipProductsStatus.LOADING);

    try {
      if (!isConnected && !(await reconnect())) {
        throw new Error('Store connection failed');
      }

      const products = await fetchProducts({ skus: tipProductIds, type: 'in-app' });

      tips = configuredTipProducts.flatMap(({ id, kind }) => {
        const product = products?.find((item) => item.id === id);

        return product?.displayPrice ? [{ id, kind, displayPrice: product.displayPrice }] : [];
      });
    } catch {
      tips = [];
    }

    if (requestId !== requestIdRef.current) {
      return;
    }

    setTipProducts(tips);
    setTipProductsStatus(
      tips.length === configuredTipProducts.length ? TipProductsStatus.READY : TipProductsStatus.ERROR,
    );
  }, [isConnected, reconnect]);

  return { tipProducts, tipProductsStatus, loadTipProducts, resetTipProducts };
}
