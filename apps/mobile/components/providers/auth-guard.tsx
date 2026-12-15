import { useEffect } from 'react';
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

  useEffect(() => {
    if (isLoading) return;

    const inAuthGroup = (segments[0] as string) === '(auth)';

    // Signed out, every way leads to the welcome page, the one way in (#262).
    if (!user) {
      if (!inAuthGroup) router.replace('/(auth)/welcome');
    } else if (inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [user, isLoading, router, segments]);

  return <>{children}</>;
}
