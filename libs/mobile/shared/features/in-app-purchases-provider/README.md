# mobile-shared-features-in-app-purchases-provider

`InAppPurchasesProvider` owns the store connection and the support sheet. Call `openSupportSheet` from `useInAppPurchasesContext()` to open the sheet and load current store prices. The provider keeps products and purchase state private.

`useIAP` and `createPurchaseFlow` process store updates and recover unfinished tips even when the sheet is closed. A paid tip sets `hasTipped` before the SDK finishes it as a consumable. If the write fails, the sheet still acknowledges payment and recovery retries the write before finishing.
