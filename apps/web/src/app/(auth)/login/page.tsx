import type { Metadata } from 'next';
import { LoginView } from '@/components/auth/login-view';
import { safeNextPath } from '@/lib/routes';

export const metadata: Metadata = { title: 'Sign in | MoniCat' };

type Search = Promise<Record<string, string | string[] | undefined>>;

const one = (value: string | string[] | undefined) => (typeof value === 'string' ? value : null);

export default async function LoginPage({ searchParams }: { searchParams: Search }) {
  const params = await searchParams;
  return (
    <LoginView
      next={safeNextPath(one(params.next))}
      initialEmail={one(params.email) ?? ''}
      error={one(params.error)}
    />
  );
}
