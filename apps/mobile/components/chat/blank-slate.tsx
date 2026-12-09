import { ScrollView, View } from 'react-native';
import Animated, { FadeOut } from 'react-native-reanimated';

import { Mascot, type MascotMood } from '@/components/brand/mascot';
import { IconSymbol, type IconSymbolName } from '@/components/ui/icon-symbol';
import { Press } from '@/components/ui/press';
import { Text } from '@/components/ui/text';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { tid } from '@/lib/test-ids';
import { formatMoney } from '@repo/core';

type Starter = { title: string; meta: string; send: string; icon: IconSymbolName };

/** A lunch and a month's food in the currencies with no decimals; the rest use 12.50 and 450. */
const SAMPLE_MAJOR: Record<string, { lunch: number; food: number }> = {
  JPY: { lunch: 1200, food: 45000 },
  KRW: { lunch: 12000, food: 450000 },
  VND: { lunch: 120000, food: 4500000 },
};

/** The chat's sample lunch in the main currency: "12.50", or "1200" in yen. */
export function sampleLunch(currency: string): string {
  const lunch = SAMPLE_MAJOR[currency.toUpperCase()]?.lunch;
  return lunch === undefined ? '12.50' : String(lunch);
}

export function chatStarters(currency: string): Starter[] {
  const lunch = sampleLunch(currency);
  const food = formatMoney((SAMPLE_MAJOR[currency.toUpperCase()]?.food ?? 450) * 100, currency, { whole: true });
  return [
    { title: 'Log a lunch', meta: `${lunch} at Mamak Ali`, send: `lunch ${lunch} at Mamak Ali`, icon: 'silverware-fork-knife' },
    { title: 'Set a budget', meta: `${food} for food`, send: `Set a ${food} food budget`, icon: 'calendar-blank' },
    { title: 'Ask Moni', meta: 'what it can do', send: 'What can you do?', icon: 'chat-question-outline' },
  ];
}

const LEAVE = FadeOut.duration(160);

/** The empty thread's hello, top left: the chat's one cat, then the greeting. */
export function BlankGreeting({ name, mood }: { name: string | null; mood: MascotMood }) {
  const first = name?.trim().split(/\s+/)[0];
  return (
    <Animated.View
      exiting={LEAVE}
      className="px-5 pt-6"
    >
      <View className="mb-4">
        <Mascot
          testID={tid('chat', 'blank', 'cat')}
          mood={mood}
          size={72}
          pop
          alive
          interactive
        />
      </View>
      <Text
        variant="screenTitle"
        className="text-foreground"
      >
        {`Hi${first ? ` ${first}` : ''}.`}
      </Text>
      <Text
        variant="screenTitle"
        className="text-muted"
      >
        What did you spend?
      </Text>
    </Animated.View>
  );
}

/** Three things to try, side by side above the composer; the third peeks off the edge. */
export function StarterCards({ currency, onStarter }: { currency: string; onStarter: (text: string) => void }) {
  const tokens = useThemeTokens();
  return (
    <Animated.View exiting={LEAVE}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-2 px-3"
      >
        {chatStarters(currency).map((starter, index) => (
          <Press
            key={starter.send}
            testID={tid('chat', 'starter', index)}
            onPress={() => onStarter(starter.send)}
            className="flex-row items-center gap-3 rounded-tile bg-card py-3 pl-3.5 pr-4"
          >
            <IconSymbol
              name={starter.icon}
              size={20}
              color={tokens.foreground}
            />
            <View>
              <Text className="text-[15px] leading-[20px] font-display-bold text-foreground">
                {starter.title}
              </Text>
              <Text
                variant="meta"
                className="text-muted"
              >
                {starter.meta}
              </Text>
            </View>
          </Press>
        ))}
      </ScrollView>
    </Animated.View>
  );
}
