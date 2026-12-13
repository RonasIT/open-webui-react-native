import * as Sentry from '@sentry/react-native';
import { Purchase, PurchaseFlow } from 'expo-iap';
import { useAppStateChange } from '@open-webui-react-native/shared/utils/use-app-state-change';

export function usePurchaseRecovery(
  flow: PurchaseFlow<Purchase> | undefined,
  isConnected: boolean,
  reconnect: () => Promise<boolean>,
): void {
  const recoverPurchases = async (): Promise<void> => {
    if (!flow) {
      return;
    }

    try {
      if (isConnected) {
        await flow.recoverPurchases();
      } else {
        // NOTE: useIAP calls recoverPurchases() itself once connected.
        await reconnect();
      }
    } catch {
      Sentry.captureException(new Error('Failed to recover tip purchases'));
    }
  };

  useAppStateChange({
    onChange: () => void recoverPurchases(),
  });
}
