import { useEffect } from 'react';
import { View } from 'react-native';

import { Mascot } from '@/components/brand/mascot';
import { Text } from '@/components/ui/text';
import { celebrate } from '@/lib/haptics';
import { playCue } from '@/lib/sounds';
import { tid } from '@/lib/test-ids';

export function CaughtUp({ sentence }: { sentence: string }) {
  useEffect(() => {
    celebrate();
    playCue('chime');
  }, []);
  return (
    <View
      testID={tid('review', 'caught-up')}
      className="gap-3.5 rounded-card bg-block-mint px-[18px] py-[22px]"
    >
      <Mascot
        mood="celebrate"
        size={72}
        pop
        act="toss"
      />
      <View className="gap-1">
        <Text
          variant="screenTitle"
          className="text-on-pastel"
          accessibilityRole="header"
        >
          All caught up
        </Text>
        <Text
          variant="body"
          className="text-on-pastel"
        >
          {sentence}
        </Text>
      </View>
    </View>
  );
}

/** Opened with nothing waiting. */
export function NothingToReview() {
  return (
    <View
      testID={tid('review', 'empty')}
      className="gap-3.5 rounded-card border-[1.5px] border-dashed border-hairline px-[22px] py-7"
    >
      <Mascot
        mood="happy"
        size={72}
      />
      <Text
        variant="screenTitle"
        className="text-foreground"
        accessibilityRole="header"
      >
        Nothing to review
      </Text>
      <Text
        variant="body"
        className="text-ink-2"
      >
        Bank alerts and Moni chat entries land here until you decide. Routine ones are added for
        you and marked Auto.
      </Text>
    </View>
  );
}
