import type { Metadata } from 'next';
import { TodayScreen } from '@/components/home/today-screen';

export const metadata: Metadata = { title: 'Today | MoniCat' };

export default function TodayPage() {
  return <TodayScreen />;
}
