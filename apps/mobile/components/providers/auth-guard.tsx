import { useEffect } from 'react';
import { useRouter, useSegments } from 'expo-router';
import { needsBirthMonth } from '@repo/core';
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
    const onBirthMonth = (segments as string[])[1] === 'birth-month';

    if (!user) {
      if (!inAuthGroup) router.replace('/(auth)/login');
    } else if (needsBirthMonth(user)) {
      if (!onBirthMonth) router.replace('/(auth)/birth-month');
    } else if (inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [user, isLoading, router, segments]);

  return <>{children}</>;
}
