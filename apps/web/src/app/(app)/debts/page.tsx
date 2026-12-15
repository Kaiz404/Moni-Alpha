import type { Metadata } from 'next';
import { DebtsScreen } from '@/components/debts/debts-screen';

export const metadata: Metadata = { title: 'Debts | MoniCat' };

export default function DebtsPage() {
  return <DebtsScreen />;
}
