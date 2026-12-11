import { useContext } from 'react';
import { InAppPurchasesContext } from '../context';
import { InAppPurchasesContextValue } from '../types';

export function useInAppPurchasesContext(): InAppPurchasesContextValue {
  const context = useContext(InAppPurchasesContext);

  if (!context) {
    throw new Error('useInAppPurchasesContext must be used within InAppPurchasesProvider');
  }

  return context;
}
