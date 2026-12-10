import Constants from 'expo-constants';
import {
  endConnection,
  ErrorCode,
  ExpoPurchaseError,
  fetchProducts,
  finishTransaction,
  initConnection,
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

type PurchaseUpdatedSubscription = ReturnType<typeof purchaseUpdatedListener>;
type PurchaseErrorSubscription = ReturnType<typeof purchaseErrorListener>;

class InAppPurchaseService {
  private connectionPromise: Promise<boolean> | null = null;
  private purchaseUpdatedSubscription: PurchaseUpdatedSubscription | null = null;
  private purchaseErrorSubscription: PurchaseErrorSubscription | null = null;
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

    const purchasePromise = new Promise<boolean>((resolve, reject) => {
      this.pendingTipPurchase = { productId, resolve, reject };
    });

    try {
      await requestPurchase({
        request: {
          apple: { sku: productId },
          google: { skus: [productId] },
        },
        type: 'in-app',
      });
    } catch (error) {
      this.pendingTipPurchase = null;
      throw error;
    }

    return purchasePromise;
  }

  public async disconnect(): Promise<void> {
    this.pendingTipPurchase?.resolve(false);
    this.pendingTipPurchase = null;

    let isConnected = false;

    if (this.connectionPromise) {
      try {
        isConnected = await this.connectionPromise;
      } catch {
        isConnected = false;
      }
    }

    this.connectionPromise = null;

    this.purchaseUpdatedSubscription?.remove();
    this.purchaseUpdatedSubscription = null;
    this.purchaseErrorSubscription?.remove();
    this.purchaseErrorSubscription = null;

    if (!isConnected) {
      return;
    }

    try {
      await endConnection();
    } catch {
      // NOTE: Disconnecting an already closed store connection is not a failure the caller can act on.
    }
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

    this.purchaseUpdatedSubscription = purchaseUpdatedListener((purchase) => {
      this.handlePurchaseUpdated(purchase);
    });
    this.purchaseErrorSubscription = purchaseErrorListener((error) => {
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
    } catch (error) {
      if (pendingTipPurchase) {
        this.pendingTipPurchase = null;
        pendingTipPurchase.reject(error as ExpoPurchaseError);
      }

      return;
    }

    appStorageService.hasTipped.set(true);

    if (pendingTipPurchase) {
      this.pendingTipPurchase = null;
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
