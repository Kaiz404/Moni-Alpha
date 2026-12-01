import { useState } from 'react';
import { View } from 'react-native';

import {
  MASCOT_ACTS,
  MASCOT_MOODS,
  Mascot,
  type MascotAct,
  type MascotMood,
} from '@/components/brand/mascot';
import { Chip } from '@/components/ui/chip';
import { Page, PageScroll } from '@/components/ui/page';
import { Text } from '@/components/ui/text';
import { tid } from '@/lib/test-ids';

/** Moni's rig in every mood, with its acts and idle life, for tuning motion in a dev build. */
export default function CatPreviewPage() {
  const [mood, setMood] = useState<MascotMood>('neutral');
  const [alive, setAlive] = useState(true);
  const [act, setAct] = useState<{ move: MascotAct; id: number }>();

  return (
    <Page
      headerScrolls
      screen="profile"
      kind="pushed"
      title="Moni the cat"
    >
      <PageScroll
        className="flex-1"
        contentContainerClassName="gap-5 px-5 pb-10"
        showsVerticalScrollIndicator={false}
      >
        <View className="items-center py-6">
          <Mascot
            testID={tid('profile', 'cat', 'preview')}
            mood={mood}
            size={160}
            alive={alive}
            act={act?.move}
            actId={act?.id}
            interactive
          />
        </View>
        <Text
          variant="meta"
          className="px-1 text-ink-2"
        >
          Tap the cat, or hold a finger on it and move.
        </Text>
        <View className="flex-row flex-wrap gap-2">
          <Chip
            testID={tid('profile', 'cat', 'alive')}
            label="Alive"
            selected={alive}
            onPress={() => setAlive((on) => !on)}
          />
          {MASCOT_ACTS.map((move) => (
            <Chip
              key={move}
              testID={tid('profile', 'cat', 'act', move)}
              label={move[0]!.toUpperCase() + move.slice(1)}
              onPress={() =>
                setAct((last) => ({ move, id: (last?.id ?? 0) + 1 }))
              }
            />
          ))}
        </View>
        <View className="flex-row flex-wrap gap-2">
          {MASCOT_MOODS.map((name) => (
            <Chip
              key={name}
              testID={tid('profile', 'cat', 'mood', name)}
              label={name[0]!.toUpperCase() + name.slice(1)}
              selected={mood === name}
              onPress={() => setMood(name)}
            />
          ))}
        </View>
      </PageScroll>
    </Page>
  );
}
