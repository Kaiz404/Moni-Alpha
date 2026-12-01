import { needsBirthMonth } from '@repo/core/sign-up-age';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { BirthView } from '@/components/auth/birth-view';
import { safeNextPath } from '@/lib/routes';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Date of birth | Moni' };

type Search = Promise<{ next?: string | string[] }>;

/** A Google sign-up's month and year of birth (#155). The proxy sends it here until it gives them. */
export default async function BirthPage({ searchParams }: { searchParams: Search }) {
  const { next } = await searchParams;
  const target = safeNextPath(typeof next === 'string' ? next : null);
  const { data } = await (await createClient()).auth.getClaims();
  if (!needsBirthMonth(data?.claims)) redirect(target);
  return <BirthView next={target} />;
}
