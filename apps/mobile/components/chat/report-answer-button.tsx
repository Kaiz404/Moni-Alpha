import type { ColorValue } from 'react-native';

import { IconSymbol } from '@/components/ui/icon-symbol';
import { Press } from '@/components/ui/press';
import { tid } from '@/lib/test-ids';

/** The flag beside an AI answer that opens Report this answer. 28 round, 44 to the finger. */
export function ReportAnswerButton({
  color,
  onCard = false,
  onPress,
}: {
  color: ColorValue;
  /** On Moni's Ink card, which presses darker than the thread. */
  onCard?: boolean;
  onPress: () => void;
}) {
  return (
    <Press
      testID={tid('chat', 'answer', 'report')}
      accessibilityLabel="Report this answer"
      hitSlop={8}
      radius={{ rest: 14, pressed: 12 }}
      pressedClassName={onCard ? 'bg-moni-card-pressed' : 'bg-hairline'}
      className="h-7 w-7 items-center justify-center"
      onPress={onPress}
    >
      <IconSymbol
        name="flag-outline"
        size={16}
        color={color}
      />
    </Press>
  );
}
