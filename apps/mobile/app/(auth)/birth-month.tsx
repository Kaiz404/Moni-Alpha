import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { isOldEnoughToSignUp } from '@repo/types';

import {
  BirthMonthField,
  birthMonthOf,
  type BirthPick,
} from '@/components/auth/birth-month-field';
import { LoginError } from '@/components/auth/login-notice';
import { Lockup } from '@/components/brand/lockup';
import { Button } from '@/components/ui/button';
import { Page } from '@/components/ui/page';
import { Text } from '@/components/ui/text';
import { deleteAccount } from '@/lib/auth/account-functions';
import { useAuth } from '@/lib/auth/auth-context';
import { tid } from '@/lib/test-ids';

/**
 * A Google sign-up skips Create account's form, so it gives its month and year of birth here
 * before the app opens (#155). Under 18 deletes the new account and shows Create account's refusal.
 */
export default function BirthMonthScreen() {
  const { saveBirthMonth, signOut } = useAuth();
  const [birth, setBirth] = useState<BirthPick>({ month: null, year: null });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const leave = async (params?: { refused: 'age' }) => {
    await signOut();
    router.replace({ pathname: '/(auth)/login', params });
  };

  const submit = async () => {
    const birthMonth = birthMonthOf(birth);
    if (!birthMonth) {
      setProblem('Add your date of birth.');
      return;
    }
    setBusy(true);
    setProblem(null);
    if (!isOldEnoughToSignUp(birthMonth, new Date())) {
      await deleteAccount();
      await leave({ refused: 'age' });
      return;
    }
    const { error } = await saveBirthMonth(birthMonth);
    if (error) {
      setBusy(false);
      setProblem("Moni couldn't save that. Try again.");
    }
  };

  return (
    <Page
      screen="auth"
      kind="bare"
    >
      <ScrollView
        className="flex-1"
        contentContainerClassName="gap-6 px-5 pb-10"
        showsVerticalScrollIndicator={false}
      >
        <Lockup
          kind="horizontal"
          size={44}
        />
        <Text
          variant="screenTitle"
          className="mt-3 text-foreground"
        >
          One more step
        </Text>
        <View className="gap-4">
          <BirthMonthField
            value={birth}
            onChange={(next) => {
              setBirth(next);
              setProblem(null);
            }}
            thisYear={new Date().getFullYear()}
            disabled={busy}
          />
          {problem ? (
            <View className="-mt-2">
              <LoginError message={problem} />
            </View>
          ) : null}
          <Button
            testID={tid('auth', 'birth', 'continue')}
            className="mt-2"
            label="Continue"
            loading={busy}
            loadingLabel="Saving…"
            onPress={() => void submit()}
          />
        </View>
        <Button
          testID={tid('auth', 'birth', 'sign-out')}
          variant="tertiary"
          className="self-center"
          label="Use another account"
          disabled={busy}
          onPress={() => void leave()}
        />
      </ScrollView>
    </Page>
  );
}
