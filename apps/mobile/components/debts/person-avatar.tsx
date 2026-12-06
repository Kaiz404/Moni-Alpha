import { View } from 'react-native';

import { Text } from '@/components/ui/text';

const TINTS = [
  'bg-chart-3',
  'bg-chart-1',
  'bg-chart-6',
  'bg-chart-2',
  'bg-chart-5',
  'bg-chart-4',
] as const;

/** The same person always gets the same chart colour, solid with an Ink initial. */
export function tintFor(name: string): string {
  let hash = 0;
  for (const char of name.trim().toLowerCase())
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return TINTS[hash % TINTS.length];
}

/** A rounded-square initial: 42 in rows, 52 on the debt page, 24 heading a split's grid. Closed debts go Sand. */
export function PersonAvatar({
  name,
  size = 42,
  closed = false,
}: {
  name: string;
  size?: 24 | 42 | 52;
  closed?: boolean;
}) {
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      className={`items-center justify-center ${size === 24 ? 'rounded-[9px]' : 'rounded-[16px]'} ${closed ? 'bg-sand' : tintFor(name)}`}
      style={{ width: size, height: size }}
    >
      <Text
        className={`font-display-bold ${closed ? 'text-ink-2' : 'text-on-category'} ${size === 52 ? 'text-[22px] leading-[26px]' : size === 24 ? 'text-[12px] leading-[16px]' : 'text-[18px] leading-[22px]'}`}
      >
        {name.trim().charAt(0).toUpperCase() || '?'}
      </Text>
    </View>
  );
}
