import { Purchase, PurchaseFlow } from 'expo-iap';
import { useAppStateChange } from '@open-webui-react-native/shared/utils/use-app-state-change';
import { captureTipError } from '../utils';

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
    } catch (error) {
      captureTipError('Failed to recover tip purchases', error);
    }
  };

  useAppStateChange({
    onChange: () => void recoverPurchases(),
  });
}
