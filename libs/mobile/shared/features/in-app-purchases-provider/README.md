# mobile-shared-features-in-app-purchases-provider

InAppPurchasesProvider owns the store connection through expo-iap/useIAP. Consumers use useInAppPurchasesContext for tip products and purchase state. The SDK purchase flow finishes consumable tips and recovers unfinished purchases; the paid-tip flag is persisted before finishing.
