import * as Sentry from '@sentry/react-native';
import { onlineManager } from '@tanstack/react-query';
import { Purchase, PurchaseFlow } from 'expo-iap';
import { useEffect } from 'react';
import { AppState } from 'react-native';

export function usePurchaseRecovery(
  flow: PurchaseFlow<Purchase> | undefined,
  isConnected: boolean,
  reconnect: () => Promise<boolean>,
): void {
  useEffect(() => {
    if (!flow) {
      return;
    }

    const recover = async (): Promise<void> => {
      try {
        // NOTE: Play can disconnect without updating connected. useIAP recovers on a new connection.
        if ((await reconnect()) && isConnected) {
          await flow.recoverPurchases();
        }
      } catch {
        Sentry.captureException(new Error('Failed to recover tip purchases'));
      }
    };

    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void recover();
      }
    });
    const unsubscribe = onlineManager.subscribe((isOnline) => {
      if (isOnline) {
        void recover();
      }
    });

    return (): void => {
      subscription.remove();
      unsubscribe();
    };
  }, [flow, isConnected, reconnect]);
}
