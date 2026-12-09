import {
  newWalletValues,
  WalletForm,
} from '@/components/wallets/wallet-form';
import { deviceCurrency, useHasWallet, useMainCurrency } from '@/lib/finance/main-currency';

export default function NewWalletScreen() {
  const mainCurrency = useMainCurrency();
  // The first wallet sets the main currency, so it starts in the phone's own.
  const currency = useHasWallet() ? mainCurrency : deviceCurrency();
  return (
    <WalletForm
      mode={{ kind: 'new' }}
      initial={newWalletValues(currency)}
    />
  );
}
