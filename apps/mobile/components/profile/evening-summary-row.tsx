import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useValue } from '@legendapp/state/react';
import type { HabitRhythm } from '@repo/types';
import { useState } from 'react';
import { Modal, Platform, View } from 'react-native';

import { ProfileRow } from '@/components/profile/profile-row';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Press } from '@/components/ui/press';
import { Sheet, SheetRows } from '@/components/ui/sheet/sheet';
import { Text } from '@/components/ui/text';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { habitSettings, saveHabitPreferences } from '@/lib/habit/habit';
import { profilePreferences$ } from '@/lib/store';
import { tid } from '@/lib/test-ids';
import { showToast } from '@/lib/toast/toast-store';
import { RHYTHMS } from '@repo/core';

/** Glossary time: "9:00 pm" from "21:00". */
export function reminderLabel(time: string): string {
  const [hours, minutes] = time.split(':').map(Number) as [number, number];
  return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${hours < 12 ? 'am' : 'pm'}`;
}

const pad = (value: number) => String(value).padStart(2, '0');

async function save(patch: { habit_rhythm?: HabitRhythm; habit_reminder_time?: string }) {
  if (!(await saveHabitPreferences(patch)))
    showToast({ text: "Couldn't change the evening summary. Try again.", tone: 'removed' });
}

function pickTime(time: string) {
  const [hours, minutes] = time.split(':').map(Number) as [number, number];
  const value = new Date();
  value.setHours(hours, minutes, 0, 0);
  DateTimePickerAndroid.open({
    mode: 'time',
    value,
    onChange: (event, date) => {
      if (event.type === 'set' && date) void save({ habit_reminder_time: `${pad(date.getHours())}:${pad(date.getMinutes())}` });
    },
  });
}

/**
 * Profile's Evening summary row and its sheet: how often Moni sends today's summary (the chain
 * counts on this rhythm) and at what time.
 */
export function EveningSummaryRow() {
  const tokens = useThemeTokens();
  const { rhythm, reminderTime } = useValue(() => habitSettings(profilePreferences$.get()));
  const [sheet, setSheet] = useState<'closed' | 'open' | 'closing'>('closed');

  return (
    <>
      <ProfileRow
        testID={tid('profile', 'evening-summary')}
        icon="bell-ring-outline"
        tint="lemon"
        title="Evening summary"
        meta={`${RHYTHMS[rhythm].label} at ${reminderLabel(reminderTime)}`}
        chevron="down"
        onPress={() => setSheet('open')}
      />
      <Modal
        transparent
        visible={sheet !== 'closed'}
        animationType="none"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => setSheet('closing')}
      >
        <Sheet
          open={sheet === 'open'}
          onDismiss={() => setSheet('closing')}
          onExited={() => setSheet('closed')}
          size="fit"
          title="Evening summary"
          note="Moni sends today's spending at this time. Your chain counts on this rhythm."
          closeLabel="Close"
        >
          <SheetRows>
            {(Object.keys(RHYTHMS) as HabitRhythm[]).map((option) => {
              const selected = option === rhythm;
              return (
                <Press
                  key={option}
                  testID={tid('profile', 'rhythm', option)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={RHYTHMS[option].label}
                  className="min-h-[56px] flex-row items-center gap-3.5 px-[18px] py-3"
                  onPress={() => {
                    if (!selected) void save({ habit_rhythm: option });
                  }}
                >
                  <Text
                    variant="rowTitle"
                    className="min-w-0 flex-1 text-foreground"
                    numberOfLines={1}
                  >
                    {RHYTHMS[option].label}
                  </Text>
                  <IconSymbol
                    name={selected ? 'radiobox-marked' : 'radiobox-blank'}
                    size={24}
                    color={selected ? tokens.foreground : tokens.muted}
                  />
                </Press>
              );
            })}
            {Platform.OS === 'android' ? (
              <Press
                testID={tid('profile', 'reminder-time')}
                accessibilityLabel={`Time, ${reminderLabel(reminderTime)}`}
                className="min-h-[56px] flex-row items-center gap-3.5 px-[18px] py-3"
                onPress={() => pickTime(reminderTime)}
              >
                <Text
                  variant="rowTitle"
                  className="min-w-0 flex-1 text-foreground"
                >
                  Time
                </Text>
                <View className="flex-row items-center gap-1">
                  <Text
                    variant="body"
                    className="text-ink-2"
                  >
                    {reminderLabel(reminderTime)}
                  </Text>
                  <IconSymbol
                    name="chevron-right"
                    size={20}
                    color={tokens.muted}
                  />
                </View>
              </Press>
            ) : null}
          </SheetRows>
        </Sheet>
      </Modal>
    </>
  );
}
