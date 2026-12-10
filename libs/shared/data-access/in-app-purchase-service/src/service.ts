import Constants from 'expo-constants';
import {
  ErrorCode,
  ExpoPurchaseError,
  fetchProducts,
  finishTransaction,
  initConnection,
  isUserCancelledError,
  purchaseErrorListener,
  Purchase,
  purchaseUpdatedListener,
  requestPurchase,
} from 'expo-iap';
import { appStorageService } from '@open-webui-react-native/shared/data-access/storage';

export enum TipProductKind {
  SMALL = 'small',
  MEDIUM = 'medium',
  LARGE = 'large',
}

export interface TipProduct {
  id: string;
  kind: TipProductKind;
  displayPrice: string;
}

interface PendingTipPurchase {
  productId: string;
  resolve: (isPurchased: boolean) => void;
  reject: (error: ExpoPurchaseError) => void;
}

interface ConfiguredTipProduct {
  id: string;
  kind: TipProductKind;
}

class InAppPurchaseService {
  private connectionPromise: Promise<boolean> | null = null;
  private pendingTipPurchase: PendingTipPurchase | null = null;

  public async fetchTipProducts(): Promise<Array<TipProduct>> {
    await this.connect();

    const configuredTipProducts = this.getConfiguredTipProducts();
    const products = await fetchProducts({
      skus: configuredTipProducts.map(({ id }) => id),
      type: 'in-app',
    });

    return configuredTipProducts.flatMap(({ id, kind }) => {
      const product = products?.find(({ id: fetchedId }) => fetchedId === id);

      return product?.displayPrice ? [{ id, kind, displayPrice: product.displayPrice }] : [];
    });
  }

  // NOTE: Resolves false when the person cancels the store sheet, so the caller shows nothing for a cancel.
  public async buyTip(productId: string): Promise<boolean> {
    await this.connect();

    if (this.pendingTipPurchase) {
      throw new Error('A tip purchase is already in progress');
    }

    const pendingTipPurchase: PendingTipPurchase = {
      productId,
      resolve: () => undefined,
      reject: () => undefined,
    };
    const purchasePromise = new Promise<boolean>((resolve, reject) => {
      pendingTipPurchase.resolve = resolve;
      pendingTipPurchase.reject = reject;
    });

    this.pendingTipPurchase = pendingTipPurchase;

    try {
      await requestPurchase({
        request: {
          apple: { sku: productId },
          google: { skus: [productId] },
        },
        type: 'in-app',
      });
    } catch (error) {
      if (this.pendingTipPurchase === pendingTipPurchase) {
        this.pendingTipPurchase = null;
      }

      // NOTE: Cancelling the store sheet can reject this call as well as arrive through the error listener.
      if (isUserCancelledError(error)) {
        return false;
      }

      throw error;
    }

    return purchasePromise;
  }

  private async connect(): Promise<void> {
    if (!this.connectionPromise) {
      this.connectionPromise = this.initializeConnection();
    }

    try {
      await this.connectionPromise;
    } catch (error) {
      this.connectionPromise = null;
      throw error;
    }
  }

  private async initializeConnection(): Promise<boolean> {
    const isConnected = await initConnection();

    if (!isConnected) {
      throw new Error('Store connection failed');
    }

    // NOTE: Listeners stay registered for the life of the connection, so a purchase completing after its sheet closed still finishes.
    purchaseUpdatedListener((purchase) => {
      this.handlePurchaseUpdated(purchase);
    });
    purchaseErrorListener((error) => {
      this.handlePurchaseError(error);
    });

    return isConnected;
  }

  private async handlePurchaseUpdated(purchase: Purchase): Promise<void> {
    const isTipPurchase = this.getConfiguredTipProducts().some(({ id }) => id === purchase.productId);

    // NOTE: A pending purchase is granted and finished only when it completes; the store delivers it again then.
    if (!isTipPurchase || purchase.purchaseState !== 'purchased') {
      return;
    }

    const pendingTipPurchase =
      this.pendingTipPurchase?.productId === purchase.productId ? this.pendingTipPurchase : null;

    try {
      await finishTransaction({ purchase, isConsumable: true });
    } catch {
      // NOTE: The purchase is already paid for, so a failed finish must not be reported as a failed purchase; the store redelivers unfinished transactions and the finish is retried then.
    }

    appStorageService.hasTipped.set(true);

    if (pendingTipPurchase) {
      if (this.pendingTipPurchase === pendingTipPurchase) {
        this.pendingTipPurchase = null;
      }

      pendingTipPurchase.resolve(true);
    }
  }

  private handlePurchaseError(error: ExpoPurchaseError): void {
    const pendingTipPurchase = this.pendingTipPurchase;

    if (!pendingTipPurchase || (error.productId && error.productId !== pendingTipPurchase.productId)) {
      return;
    }

    this.pendingTipPurchase = null;

    if (error.code === ErrorCode.UserCancelled) {
      pendingTipPurchase.resolve(false);
    } else {
      pendingTipPurchase.reject(error);
    }
  }

  private getConfiguredTipProducts(): Array<ConfiguredTipProduct> {
    // NOTE: Product ids are unique per store app, so the dev app uses the same names with an extra prefix.
    const bundleId = Constants.expoConfig?.ios?.bundleIdentifier ?? Constants.expoConfig?.android?.package;
    const prefix = bundleId?.endsWith('.dev') ? 'openmobileui.dev.' : 'openmobileui.';

    return Object.values(TipProductKind).map((kind) => ({
      id: `${prefix}tip.${kind}`,
      kind,
    }));
  }
}

export const inAppPurchaseService = new InAppPurchaseService();
