# mobile-shared-features-in-app-purchases-provider

`InAppPurchasesProvider` owns the store connection and the support sheet. Call `openSupportSheet` from `useInAppPurchasesContext()` to open the sheet and load current store prices. The provider keeps products and purchase state private.

The provider also opens the sheet once on its own: `handleNewChatReplyFinished`, called when the first reply in a new chat finishes, counts new chats on the phone and opens the sheet on the 30th, unless the person has tipped (`hasTipped`) or has already seen it (`supportSheetShownAt`). Both marks are stored on the phone, so they survive sign-out.

`useIAP` and `createPurchaseFlow` process store updates and recover unfinished tips even when the sheet is closed. Paid tips are finished as consumables by the SDK.
