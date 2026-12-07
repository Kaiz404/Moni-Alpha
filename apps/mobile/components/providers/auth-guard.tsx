import { useEffect, useRef } from 'react';
import { useRouter, useSegments } from 'expo-router';
import { useAuth } from '@/lib/auth/auth-context';

export function AuthGuard({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const segments = useSegments();
  // Signing out lands on sign in; only a phone that opens signed out starts at the welcome page.
  const signedInBefore = useRef(false);

  useEffect(() => {
    if (isLoading) return;

    const inAuthGroup = (segments[0] as string) === '(auth)';

    if (user) signedInBefore.current = true;
    if (!user) {
      if (!inAuthGroup) router.replace(signedInBefore.current ? '/(auth)/login' : '/(auth)/welcome');
    } else if (inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [user, isLoading, router, segments]);

  return <>{children}</>;
}
