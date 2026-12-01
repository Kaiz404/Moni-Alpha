import React, {
  createContext,
  useContext,
  useEffect,
  useState,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import {
  birthMonthSchema,
  isOldEnoughToSignUp,
  signInSchema,
  signUpSchema,
  type BirthMonth,
} from '@repo/types';
import { supabase } from '@/lib/supabase/client';
import { syncBillReminders } from '@/lib/notifications/bill-reminder';
import { store } from '@/lib/store';
import {
  configureGoogleSignIn,
  signInWithGoogleNative,
  signOutGoogleNative,
} from '@/lib/auth/google-signin';
import { pruneCompleted } from '@/lib/ai/processing-queue';
import { clearDefaultWalletCache } from '@/lib/wallets/default-wallet';

type AuthContextType = {
  user: User | null;
  session: Session | null;
  isLoading: boolean;
  signIn: (
    email: string,
    password: string,
  ) => Promise<{ error: Error | null }>;
  signUp: (
    email: string,
    password: string,
    displayName: string,
    birthMonth: BirthMonth,
  ) => Promise<{ error: Error | null; session: Session | null }>;
  signInWithGoogle: () => Promise<{
    error: Error | null;
    cancelled?: boolean;
  }>;
  /** Keeps a Google sign-up's month and year of birth where email sign-up keeps them. */
  saveBirthMonth: (birthMonth: BirthMonth) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | undefined>(
  undefined,
);

export function AuthProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    configureGoogleSignIn();
    const stopWatching = store.watchSession();

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      setIsLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
    });

    return () => {
      stopWatching();
      subscription.unsubscribe();
    };
  }, []);

  const signIn = async (email: string, password: string) => {
    const parsed = signInSchema.safeParse({ email, password });
    if (!parsed.success) {
      return {
        error: new Error(
          parsed.error.errors[0]?.message ?? 'Invalid input',
        ),
      };
    }
    const { error } = await supabase.auth.signInWithPassword({
      email: parsed.data.email,
      password: parsed.data.password,
    });
    return { error: error ? new Error(error.message) : null };
  };

  const signUp = async (
    email: string,
    password: string,
    displayName: string,
    birthMonth: BirthMonth,
  ) => {
    const birth = birthMonthSchema.safeParse(birthMonth);
    if (!birth.success || !isOldEnoughToSignUp(birth.data, new Date())) {
      return {
        error: new Error('Moni is for people 18 and over.'),
        session: null,
      };
    }
    const parsed = signUpSchema.safeParse({
      email,
      password,
      displayName,
    });
    if (!parsed.success) {
      return {
        error: new Error(
          parsed.error.errors[0]?.message ?? 'Invalid input',
        ),
        session: null,
      };
    }
    const { data, error } = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: {
        data: {
          display_name: parsed.data.displayName,
          birth_month: birth.data,
        },
      },
    });
    if (error)
      return { error: new Error(error.message), session: null };
    return { error: null, session: data.session ?? null };
  };

  const signInWithGoogle = async () => {
    return signInWithGoogleNative();
  };

  const saveBirthMonth = async (birthMonth: BirthMonth) => {
    const { error } = await supabase.auth.updateUser({
      data: { birth_month: birthMonth },
    });
    return { error: error ? new Error(error.message) : null };
  };

  const signOut = () =>
    store.signOutEverywhere({
      beforeClear: async () => {
        clearDefaultWalletCache();
        // A capture waiting on the backend must not land in the next account on this phone.
        pruneCompleted();
        await syncBillReminders([]).catch(() => {});
        await import('@/lib/notifications/evening')
          .then(({ syncEveningNotifications }) => syncEveningNotifications([]))
          .catch(() => {});
      },
      afterClear: signOutGoogleNative,
    });

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        isLoading,
        signIn,
        signUp,
        signInWithGoogle,
        saveBirthMonth,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
