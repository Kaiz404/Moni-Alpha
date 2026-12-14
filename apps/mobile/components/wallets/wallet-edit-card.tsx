import { Canvas } from '@shopify/react-native-skia';
import { useIsFocused } from 'expo-router';
import { useRef, useState } from 'react';
import {
  TextInput,
  View,
  type TextInputInstance,
} from 'react-native';
import { walletFinishes, type WalletFinish } from '@repo/design';

import { IconSymbol } from '@/components/ui/icon-symbol';
import { Press } from '@/components/ui/press';
import { Text } from '@/components/ui/text';
import { FinishArt } from '@/components/wallets/finish-art';
import {
  WALLET_TINT_CLASS,
  WalletBadge,
} from '@/components/wallets/wallet-icon';
import {
  WALLET_TYPE_OPTIONS,
  type WalletKind,
} from '@/constants/wallet-form';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { groupTypedAmount } from '@/lib/amount/amount-input';
import { tid } from '@/lib/test-ids';
import { useMotionClock } from '@/lib/theme/motion-clock';
import {
  amountPlaceholder,
  currencyDecimals,
  currencySymbol,
  walletTint,
} from '@repo/core';

export const WALLET_EDIT_CARD_HEIGHT = 214;
export const WALLET_NAME_MAX = 30;

/** Edit wallet shows the balance; New wallet types its starting balance on the card. */
export type CardBalance =
  | { kind: 'shown'; text: string }
  | {
      kind: 'typed';
      value: string;
      onChange: (value: string) => void;
    };

const PILL_FILL = 'rgba(255,253,248,0.45)';

/**
 * CU-EW A: the wallet's card at the page's width, the one place its name, type and icon show. The
 * name edits on the card, the type pill opens the type sheet, and the icon is the linked app's own.
 * Without `onPickCurrency` the currency is locked.
 */
export function WalletEditCard({
  walletId,
  app,
  name,
  onName,
  type,
  onPickType,
  cardStyleId,
  finish,
  currency,
  onPickCurrency,
  balance,
}: {
  walletId: string | null;
  /** The app the wallet reads alerts from, saved or not. */
  app: string | null;
  name: string;
  onName: (name: string) => void;
  type: WalletKind;
  onPickType: () => void;
  cardStyleId: string;
  finish: WalletFinish;
  currency: string;
  onPickCurrency?: () => void;
  balance: CardBalance;
}) {
  const tokens = useThemeTokens();
  const tint = walletTint(cardStyleId, type);
  const color = tokens[tint];
  const [width, setWidth] = useState(0);
  const [naming, setNaming] = useState(false);
  const nameInput = useRef<TextInputInstance>(null);
  const balanceInput = useRef<TextInputInstance>(null);
  const typeLabel =
    WALLET_TYPE_OPTIONS.find((option) => option.value === type)
      ?.label ?? type;
  const faint = `${tokens.onCategory}80`;

  return (
    <View
      testID={tid('wallet', 'form', 'card')}
      className="rounded-[30px]"
      style={{
        height: WALLET_EDIT_CARD_HEIGHT,
        boxShadow: '0 18px 40px rgba(23,24,26,0.18)',
      }}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
    >
      <View
        className={`flex-1 overflow-hidden rounded-[30px] ${WALLET_TINT_CLASS[tint]}`}
      >
        {width > 0 && finish !== 'plain' ? (
          <CardFinish
            finish={finish}
            color={color}
            width={width}
          />
        ) : null}

        <View className="absolute left-5 right-5 top-5 flex-row items-start gap-3">
          <WalletBadge
            wallet={{ id: walletId, type }}
            app={app}
            size={44}
            radius={14}
            tileClassName="bg-primary-foreground"
            glyphSize={22}
            glyphColor={tokens.primary}
          />

          <View className="min-w-0 flex-1 gap-1.5">
            <View className="flex-row items-center gap-1.5">
              <TextInput
                ref={nameInput}
                testID={tid('wallet', 'form', 'name')}
                accessibilityLabel="Name"
                className={`min-w-0 shrink p-0 text-[22px] leading-[28px] font-display-bold tracking-[-0.44px] text-on-category ${naming ? 'border-b-2 border-on-category' : ''}`}
                value={name}
                onChangeText={onName}
                placeholder="Wallet name"
                placeholderTextColor={faint}
                maxLength={WALLET_NAME_MAX}
                autoCapitalize="words"
                returnKeyType="done"
                onFocus={() => setNaming(true)}
                onBlur={() => setNaming(false)}
              />
              {naming ? null : (
                <Press
                  testID={tid('wallet', 'form', 'name-edit')}
                  accessibilityLabel="Rename"
                  pressedClassName="opacity-60"
                  className="h-7 w-7 items-center justify-center opacity-55"
                  onPress={() => nameInput.current?.focus()}
                >
                  <IconSymbol
                    name="pencil-outline"
                    size={16}
                    color={tokens.onCategory}
                  />
                </Press>
              )}
            </View>
            <Press
              testID={tid('wallet', 'type')}
              accessibilityRole="button"
              accessibilityLabel={`Type, ${typeLabel}`}
              pressedClassName="opacity-80"
              className="h-[26px] flex-row items-center gap-1 self-start rounded-full pl-3 pr-2.5"
              style={{ backgroundColor: PILL_FILL }}
              onPress={onPickType}
            >
              <Text className="text-[13px] leading-4 font-display-semibold text-on-category">
                {typeLabel}
              </Text>
              <IconSymbol
                name="chevron-down"
                size={14}
                color={tokens.onCategory}
              />
            </Press>
          </View>

          {onPickCurrency ? (
            <Press
              testID={tid('wallet', 'currency')}
              accessibilityRole="button"
              accessibilityLabel={`Currency, ${currency}`}
              pressedClassName="opacity-60"
              className="h-7 flex-row items-center gap-0.5 opacity-70"
              onPress={onPickCurrency}
            >
              <Text className="text-[13px] leading-4 font-display-bold text-on-category">
                {currency}
              </Text>
              <IconSymbol
                name="chevron-down"
                size={14}
                color={tokens.onCategory}
              />
            </Press>
          ) : (
            <View
              accessible
              accessibilityLabel={`Currency, ${currency}. A wallet keeps its currency.`}
              className="h-7 flex-row items-center gap-0.5 opacity-70"
            >
              <Text className="text-[13px] leading-4 font-display-bold text-on-category">
                {currency}
              </Text>
              <IconSymbol
                name="lock-outline"
                size={12}
                color={tokens.onCategory}
              />
            </View>
          )}
        </View>

        <View className="absolute bottom-[18px] left-[22px] right-5 flex-row items-baseline">
          {balance.kind === 'shown' ? (
            <Text
              testID={tid('wallet', 'form', 'balance')}
              numberOfLines={1}
              className={BALANCE_CLASS}
              style={{ fontVariant: ['tabular-nums'] }}
            >
              {balance.text}
            </Text>
          ) : (
            <>
              <Text
                className={BALANCE_CLASS}
                suppressHighlighting
                onPress={() => balanceInput.current?.focus()}
              >
                {currencySymbol(currency)}
              </Text>
              <TextInput
                ref={balanceInput}
                testID={tid('wallet', 'form', 'starting-balance')}
                accessibilityLabel={`Starting balance in ${currency}`}
                className={`min-w-0 flex-1 p-0 ${BALANCE_TYPE}`}
                style={{ fontVariant: ['tabular-nums'] }}
                value={balance.value}
                onChangeText={(text) =>
                  balance.onChange(
                    groupTypedAmount(text, balance.value, currency),
                  )
                }
                placeholder={amountPlaceholder(currency)}
                placeholderTextColor={faint}
                keyboardType={
                  currencyDecimals(currency) === 0
                    ? 'number-pad'
                    : 'decimal-pad'
                }
                returnKeyType="done"
              />
            </>
          )}
        </View>
      </View>
    </View>
  );
}

/**
 * The input sets no line height: Android draws its "0.00" hint without the line-height span a typed
 * value gets, so the hint rose out of its line and lost its top (#260). Unset, both sit alike.
 */
const BALANCE_TYPE =
  'text-[38px] font-display-bold tracking-[-1.5px] text-on-category';
const BALANCE_CLASS = `${BALANCE_TYPE} leading-[44px]`;

/** The card's finish from the shared spec; a moving one runs while the form has focus. */
function CardFinish({
  finish,
  color,
  width,
}: {
  finish: WalletFinish;
  color: string;
  width: number;
}) {
  const clock = useMotionClock(
    useIsFocused() && walletFinishes[finish].moving,
  );
  return (
    <Canvas
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        width,
        height: WALLET_EDIT_CARD_HEIGHT,
      }}
    >
      <FinishArt
        finish={finish}
        color={color}
        width={width}
        height={WALLET_EDIT_CARD_HEIGHT}
        clock={clock}
      />
    </Canvas>
  );
}
