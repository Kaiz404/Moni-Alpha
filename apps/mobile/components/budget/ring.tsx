import type { BudgetNote } from '@repo/core';
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  useAnimatedProps,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { TintBubble } from '@/components/ui/transaction-row';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { springs } from '@repo/design';
import { resolveTransactionIcon } from '@/lib/transactions/icon';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const BOX = 44;
const STROKE = 4;
const RADIUS = (BOX - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/**
 * A category's bubble wearing its budget: a Sand track and an Ink 2 arc from
 * 12 o'clock for the share spent, on the `value` spring, a full Coral ring
 * over budget. A category with no budget shows its plain bubble.
 */
export function BudgetRing({
  icon,
  color,
  note,
}: {
  icon: string | null;
  color: string | null;
  note: BudgetNote;
}) {
  const tokens = useThemeTokens();
  const sweep = useSharedValue(0);
  const ratio = note.ratio;

  useEffect(() => {
    sweep.set(withSpring(ratio ?? 0, springs.value));
  }, [ratio, sweep]);

  const arc = useAnimatedProps(() => ({
    strokeDashoffset:
      CIRCUMFERENCE * (1 - Math.min(1, Math.max(0, sweep.get()))),
  }));

  return (
    <View
      className="items-center justify-center"
      style={{ width: BOX, height: BOX }}
    >
      {ratio !== null ? (
        <Svg
          width={BOX}
          height={BOX}
          viewBox={`0 0 ${BOX} ${BOX}`}
          style={{ position: 'absolute' }}
        >
          <Circle
            cx={BOX / 2}
            cy={BOX / 2}
            r={RADIUS}
            fill="none"
            stroke={tokens.track}
            strokeWidth={STROKE}
          />
          {ratio > 0 ? (
            <AnimatedCircle
              cx={BOX / 2}
              cy={BOX / 2}
              r={RADIUS}
              fill="none"
              stroke={
                note.tone === 'over' ? tokens.coral : tokens.ink2
              }
              strokeWidth={STROKE}
              strokeLinecap="round"
              strokeDasharray={`${CIRCUMFERENCE} ${CIRCUMFERENCE}`}
              animatedProps={arc}
              transform={`rotate(-90 ${BOX / 2} ${BOX / 2})`}
            />
          ) : null}
        </Svg>
      ) : null}
      <TintBubble
        icon={resolveTransactionIcon(icon, 'expense')}
        color={color}
        size={32}
      />
    </View>
  );
}
