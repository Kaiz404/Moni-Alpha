import { router } from 'expo-router';
import { View } from 'react-native';

import { Mascot } from '@/components/brand/mascot';
import { Button } from '@/components/ui/button';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Press } from '@/components/ui/press';
import { Text } from '@/components/ui/text';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { deviceCalendar } from '@/lib/dates/device-calendar';
import { saveHabitPreferences, useHabit } from '@/lib/habit/habit';
import { profilePreferences$ } from '@/lib/store';
import { tid } from '@/lib/test-ids';
import { useValue } from '@legendapp/state/react';
import { showsFreshStart } from '@repo/core';

/**
 * OB-C5: once Moni stops asking (14 days past the rhythm), Home offers a fresh start. Catching up
 * opens today's summary, which restarts the chain; either way the card does not come back for
 * this lapse.
 */
export function FreshStartCard({ userId }: { userId: string | null }) {
  const tokens = useThemeTokens();
  const { chain } = useHabit(userId, deviceCalendar.dayKey(new Date()));
  const seen = useValue(() => profilePreferences$.get()?.habit_fresh_start_seen);
  if (!showsFreshStart(chain, seen)) return null;
  const close = () => void saveHabitPreferences({ habit_fresh_start_seen: chain.lastDay! });
  return (
    <View className="flex-row gap-4 rounded-card bg-card p-4">
      <Mascot
        variant="tile"
        mood="happy"
        size={96}
        decorative
      />
      <View className="min-w-0 flex-1 gap-1">
        <View className="flex-row items-start gap-2">
          <Text
            variant="cardTitle"
            className="min-w-0 flex-1 text-foreground"
          >
            Fresh start
          </Text>
          <Press
            testID={tid('home', 'fresh-start', 'close')}
            accessibilityLabel="Close"
            onPress={close}
            className="-mr-2 -mt-2 h-11 w-11 items-center justify-center rounded-full"
          >
            <IconSymbol
              name="close"
              size={20}
              color={tokens.muted}
            />
          </Press>
        </View>
        <Text
          variant="body"
          className="text-ink-2"
        >
          Catch up on 2 days and your chain starts again.
        </Text>
        <Button
          testID={tid('home', 'fresh-start', 'catch-up')}
          label="Catch up"
          compact
          className="mt-2 self-start"
          onPress={() => {
            close();
            router.push('/summary');
          }}
        />
      </View>
    </View>
  );
}
