import { useAuth } from '@/lib/auth/auth-context';

/** The signed-in user's id, or null while signed out. */
export function useUserId(): string | null {
  return useAuth().user?.id ?? null;
}
