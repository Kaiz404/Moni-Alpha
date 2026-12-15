import type { ReactNode } from 'react';
import { View } from 'react-native';

import { ListCard } from '@/components/ui/list-card';
import { blockId, BoneLine } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';

/** A day's heading and total over its rows; `null` for both before the rows load. */
export function DayGroup({
  label,
  total,
  children,
}: {
  label: string | null;
  total: string | null;
  children: ReactNode;
}) {
  return (
    <View className="gap-1.5">
      <View
        nativeID={blockId('day-header')}
        className="min-h-5 flex-row items-center justify-between px-1.5"
      >
        {label === null ? (
          <BoneLine
            variant="caps"
            width={72}
          />
        ) : (
          <Text variant="caps" className="text-ink-2" accessibilityRole="header">
            {label}
          </Text>
        )}
        {total === null ? (
          <BoneLine
            variant="meta"
            width={56}
          />
        ) : (
          <Text
            variant="meta"
            className="font-display-semibold text-muted"
            style={{ fontVariant: ['tabular-nums'] }}
          >
            {total}
          </Text>
        )}
      </View>
      <ListCard settles>{children}</ListCard>
    </View>
  );
}
