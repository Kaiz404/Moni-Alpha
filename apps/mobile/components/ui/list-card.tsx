import type { ReactNode } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { useLayoutMotion } from '@/components/ui/layout-motion';
import { listSettle } from '@/components/ui/list-motion';
import { PressRows } from '@/components/ui/press';
import { Text } from '@/components/ui/text';

/** Rows reach the card's edges and keep their own padding; the card clips them to its corners. */
export function ListCard({
  children,
  className,
  settles = false,
}: {
  children: ReactNode;
  className?: string;
  /** The card's height follows rows that come and go (`ListItemMotion`). */
  settles?: boolean;
}) {
  const layout = useLayoutMotion(settles ? listSettle : undefined);
  const card = (
    <Animated.View
      layout={layout}
      className={`overflow-hidden rounded-card bg-card ${className ?? ''}`}
    >
      <PressRows>{children}</PressRows>
    </Animated.View>
  );
  if (!settles) return card;
  // Flattened into the page, the card's frame would move with every block that appears above it,
  // restarting its transition each time; on Android those restarts left it drawn out of place (#240).
  return <View collapsable={false}>{card}</View>;
}

export function ListSection({
  label,
  children,
  gap = 10,
  className,
}: {
  label: string;
  children: ReactNode;
  /** Label to card: 10 in day-grouped lists (V2F-Components), 8 on settings pages (V2H-Profile). */
  gap?: 8 | 10;
  className?: string;
}) {
  return (
    <View
      className={className}
      style={{ gap }}
    >
      <Text
        variant="caps"
        className="pl-1 text-muted"
        accessibilityRole="header"
      >
        {label}
      </Text>
      <ListCard>{children}</ListCard>
    </View>
  );
}
