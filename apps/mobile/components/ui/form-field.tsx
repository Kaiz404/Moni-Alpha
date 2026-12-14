import { forwardRef, useState } from 'react';
import { TextInput, View, type TextInputInstance, type TextInputProps } from 'react-native';
import { Text } from '@/components/ui/text';

import { useThemeTokens } from '@/hooks/use-theme-tokens';
import type { TestId } from '@/lib/test-ids';

type FormFieldProps = Omit<TextInputProps, 'testID'> & {
  testID: TestId;
  label: string;
  hint?: string;
  error?: string;
  containerClassName?: string;
};

/** Accessible, roomy form field for auth and financial entry screens. */
export const FormField = forwardRef<TextInputInstance, FormFieldProps>(
  function FormField(
    {
      testID,
      label,
      hint,
      error,
      containerClassName,
      className,
      placeholderTextColor,
      accessibilityLabel,
      onFocus,
      onBlur,
      ...props
    },
    ref,
  ) {
    const tokens = useThemeTokens();
    const helper = error ?? hint;
    const [isFocused, setIsFocused] = useState(false);

    return (
      <View className={`mb-4 ${containerClassName ?? ''}`}>
        <Text className="mb-2 text-base font-display-semibold text-foreground">
          {label}
        </Text>
        <TextInput
          {...props}
          ref={ref}
          testID={testID}
          accessibilityLabel={accessibilityLabel ?? label}
          placeholderTextColor={placeholderTextColor ?? tokens.muted}
          className={`min-h-13 rounded-2xl bg-surface-2 px-4 py-3 text-base text-foreground ${
            error
              ? 'border border-danger bg-danger/10'
              : isFocused
                ? 'border border-primary'
                : ''
          } ${className ?? ''}`}
          onFocus={(event) => {
            setIsFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setIsFocused(false);
            onBlur?.(event);
          }}
        />
        {helper ? (
          <Text
            className={`mt-2 text-xs leading-4 ${
              error ? 'text-danger' : 'text-muted'
            }`}
          >
            {helper}
          </Text>
        ) : null}
      </View>
    );
  },
);
