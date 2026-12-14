import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Keyboard,
  ScrollView,
  View,
  type ViewInstance,
} from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { Keypad } from '@/components/amount/keypad';
import { Button } from '@/components/ui/button';
import type { IconSymbolName } from '@/components/ui/icon-symbol';
import { TypingContext } from '@/components/amount/text-tile';
import { Page, usePageLift } from '@/components/ui/page';
import { Text } from '@/components/ui/text';
import {
  pressAmountKey,
  readAmount,
  type AmountSentence,
} from '@/lib/amount/amount-input';
import { tid, type Screen } from '@/lib/test-ids';
import { currencySymbol, moneySign } from '@repo/core';

/** The amount's sign and colour: expense `−` in ink, income `+` in deep mint, a transfer in Meta, a debt plain. */
export type AmountDirection =
  | 'expense'
  | 'income'
  | 'transfer'
  | 'plain';

const TONE: Record<AmountDirection, string> = {
  expense: 'text-foreground',
  income: 'text-deep-mint',
  transfer: 'text-muted',
  plain: 'text-foreground',
};

type AmountPageProps = {
  screen: Screen;
  /** Captures close with ×; amounts reached from a detail page go back with ‹. */
  header: 'task' | 'pushed';
  title: string;
  /** Digits and at most one point, as `pressAmountKey` builds them. */
  typed: string;
  onTyped: (typed: string) => void;
  /** A suggested amount: the first key replaces it instead of adding to it. */
  prefilled?: boolean;
  currency: string;
  direction: AmountDirection;
  /** Null keeps its line blank so nothing moves when one arrives; left out, the page has no line. */
  sentence?: AmountSentence | null;
  /** The control above the amount, such as a segmented control. */
  control?: ReactNode;
  /** Picker fields and the note, between the amount and the keypad. */
  children?: ReactNode;
  action: {
    label: string;
    icon?: IconSymbolName;
    onPress: () => void;
    loading?: boolean;
    loadingLabel?: string;
    disabled?: boolean;
  };
};

/** The gap kept between the button and the top of the keyboard. */
const KEYBOARD_GAP = 12;

/**
 * The keypad and the main button. While a text tile is typed in, the keypad steps aside and the
 * page slides up so the button rides above the keyboard, as `V2A-TxnDetailEdit` lifts the note's Save.
 */
function AmountBottom({
  typing,
  keypad,
  children,
}: {
  typing: boolean;
  keypad: ReactNode;
  children: ReactNode;
}) {
  const lift = usePageLift();
  const latest = useRef(lift);
  latest.current = lift;
  const bar = useRef<ViewInstance>(null);
  useEffect(() => {
    if (!typing) return;
    const fit = () => {
      const keyboard = Keyboard.metrics();
      if (!keyboard) return;
      bar.current?.measureInWindow((_x, y, _width, height) => {
        const needed =
          y +
          latest.current.current() +
          height +
          KEYBOARD_GAP -
          keyboard.screenY;
        latest.current.to(Math.max(needed, 0));
      });
    };
    fit();
    const show = Keyboard.addListener('keyboardDidShow', fit);
    return () => {
      show.remove();
      latest.current.to(0);
    };
  }, [typing]);
  return (
    <View
      ref={bar}
      className="gap-3 px-5 pb-3"
    >
      {typing ? null : (
        <Animated.View
          entering={FadeIn}
          exiting={FadeOut.duration(120)}
        >
          {keypad}
        </Animated.View>
      )}
      {children}
    </View>
  );
}

/**
 * The one page for new money (V2P-AmountPage): the amount fills the top, the
 * fields sit under it, and the Paper keypad and one 56 primary button stay at
 * the bottom. Type it, a debt, a repayment and lending more use it.
 */
export function AmountPage({
  screen,
  header,
  title,
  typed,
  onTyped,
  prefilled = false,
  currency,
  direction,
  sentence,
  control,
  children,
  action,
}: AmountPageProps) {
  const [typing, setTyping] = useState(false);
  const { display } = readAmount(typed, currency);
  const shown = `${direction === 'plain' ? '' : moneySign(direction)}${currencySymbol(currency)}${display}`;
  return (
    <TypingContext.Provider value={setTyping}>
      <Page
        screen={screen}
        kind={header}
        title={title}
      >
        <ScrollView
          className="flex-1"
          contentContainerClassName="gap-2 px-5 pb-3"
          keyboardShouldPersistTaps="handled"
        >
          {control}
          <View className="items-center pb-1 pt-2">
            <Text
              testID={tid(screen, 'amount')}
              variant="hero"
              className={TONE[direction]}
              style={{ lineHeight: 68 }}
              numberOfLines={1}
              adjustsFontSizeToFit
              accessibilityLiveRegion="polite"
              accessibilityLabel={`Amount ${shown}`}
            >
              {shown}
            </Text>
            {sentence === undefined ? null : (
              <Text
                testID={tid(screen, 'sentence')}
                variant="body"
                className={`mt-1 text-center ${sentence?.tone === 'over' ? 'text-over' : 'text-ink-2'}`}
                numberOfLines={2}
              >
                {sentence?.text ?? ' '}
              </Text>
            )}
          </View>
          {children}
        </ScrollView>
        <AmountBottom
          typing={typing}
          keypad={
            <Keypad
              screen={screen}
              typed={prefilled ? '' : typed}
              currency={currency}
              onKey={(key) =>
                onTyped(
                  pressAmountKey(
                    prefilled ? '' : typed,
                    key,
                    currency,
                  ),
                )
              }
            />
          }
        >
          <Button
            testID={tid(screen, 'submit')}
            pinned
            label={action.label}
            icon={action.icon ?? 'check'}
            onPress={action.onPress}
            loading={action.loading}
            loadingLabel={action.loadingLabel}
            disabled={action.disabled}
          />
        </AmountBottom>
      </Page>
    </TypingContext.Provider>
  );
}
