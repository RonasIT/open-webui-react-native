import { createContext } from 'react';
import { InAppPurchasesContextValue } from './types';

export const InAppPurchasesContext = createContext<InAppPurchasesContextValue | undefined>(undefined);
