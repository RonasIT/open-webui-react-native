# shared-features-use-in-app-purchases

Owns the store connection through `expo-iap/useIAP` in the root layout. Purchase callbacks finish consumable tips and persist the paid-tip flag independently of the support sheet's visibility. Settings opens the root-mounted sheet through the shared observable.
