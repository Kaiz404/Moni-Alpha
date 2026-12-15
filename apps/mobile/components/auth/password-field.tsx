import { useState, type Ref } from 'react';
import type { TextInputInstance } from 'react-native';

import { AuthField } from '@/components/auth/auth-field';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Press } from '@/components/ui/press';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { tid } from '@/lib/test-ids';

type PasswordFieldProps = {
  value: string;
  onChangeText: (value: string) => void;
  onSubmitEditing: () => void;
  /** A new account's password: its own placeholder, the 8-character hint and the new-password autofill. */
  creating?: boolean;
  invalid?: boolean;
  editable: boolean;
  autoFocus?: boolean;
  ref?: Ref<TextInputInstance>;
};

/** Password with the eye that shows it, on sign in and on a new account. */
export function PasswordField({ creating = false, ...field }: PasswordFieldProps) {
  const tokens = useThemeTokens();
  const [shown, setShown] = useState(false);
  return (
    <AuthField
      {...field}
      testID={tid('auth', 'password')}
      label="Password"
      icon="lock-outline"
      placeholder={creating ? 'Choose a password' : 'Your password'}
      hint={creating ? 'At least 8 characters' : undefined}
      secureTextEntry={!shown}
      autoCapitalize="none"
      autoCorrect={false}
      autoComplete={creating ? 'password-new' : 'password'}
      returnKeyType="go"
      trailing={
        <Press
          testID={tid('auth', 'password', 'reveal')}
          onPress={() => setShown((now) => !now)}
          accessibilityLabel={shown ? 'Hide password' : 'Show password'}
          hitSlop={2}
          className="h-11 w-11 items-center justify-center rounded-full"
        >
          <IconSymbol
            name={shown ? 'eye-off-outline' : 'eye-outline'}
            size={20}
            color={tokens.ink2}
          />
        </Press>
      }
    />
  );
}
