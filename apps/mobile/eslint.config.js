// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierConfig = require('eslint-config-prettier/flat');

module.exports = defineConfig([
  expoConfig,
  prettierConfig,
  {
    ignores: ['dist/*'],
  },
  {
    files: ['plugins/**/*.js'],
    languageOptions: { globals: { __dirname: 'readonly' } },
  },
  {
    rules: {
      // Existing effect-driven sync and live-time UI intentionally use these
      // patterns. Keep dependency validation enabled; only disable the React
      // Compiler rules they are incompatible with.
      'react-hooks/purity': 'off',
      'react-hooks/refs': 'off',
      'react-hooks/set-state-in-effect': 'off',
      // TypeScript already checks namespace members; the rule cost ~13 s of a 33 s cold lint.
      'import/namespace': 'off',
    },
  },
  {
    // Tests require() after jest.mock/resetModules, and Sentry loads its SDK lazily so a failed load cannot crash startup.
    files: ['**/__tests__/**', 'lib/observability/sentry.ts'],
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
  {
    // Follow-up: these effect/memo dependency lists need a logic change, not a lint edit.
    files: ['app/transaction/new.tsx', 'components/budget/use-budget.ts'],
    rules: { 'react-hooks/exhaustive-deps': 'off' },
  },
  {
    files: ['app/**/*.{ts,tsx}', 'components/**/*.{ts,tsx}'],
    ignores: ['components/ui/text.tsx', '**/__tests__/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'react-native',
              importNames: ['Text'],
              message:
                "Import Text from '@/components/ui/text' so it renders in Funnel Display.",
            },
            {
              name: 'expo-haptics',
              message:
                "Call the moment functions in '@/lib/haptics' (keypadTap, approve, notMine, ...) so every haptic follows the tokens.md table.",
            },
          ],
        },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "Property[key.name=/^(backgroundColor|borderColor|color)$/] > LogicalExpression[operator='??'][right.type='Identifier'][right.name='undefined']",
          message:
            "An inline colour of undefined still overrides the className's colour and paints nothing. Leave the key out when there is no colour: style={c ? { backgroundColor: c } : undefined}.",
        },
      ],
    },
  },
]);
