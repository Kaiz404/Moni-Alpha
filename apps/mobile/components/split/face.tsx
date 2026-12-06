import { View } from 'react-native';

import { tintFor } from '@/components/debts/person-avatar';
import { Text } from '@/components/ui/text';

const TYPE = {
  24: 'text-[11px] leading-[14px]',
  32: 'text-[13px] leading-[16px]',
  44: 'text-[18px] leading-[22px]',
} as const;

/** A person in a split: a round initial in the colour their debts use, the same in every row. */
export function Face({ name, size = 32, muted = false }: { name: string; size?: keyof typeof TYPE; muted?: boolean }) {
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      className={`items-center justify-center rounded-full ${muted ? 'bg-sand' : tintFor(name)}`}
      style={{ width: size, height: size }}
    >
      <Text className={`font-display-bold ${muted ? 'text-muted' : 'text-on-category'} ${TYPE[size]}`}>
        {name.trim().charAt(0).toUpperCase() || '?'}
      </Text>
    </View>
  );
}

/** Who had an item, as overlapping faces. */
export function FaceStack({ names }: { names: string[] }) {
  return (
    <View className="flex-row">
      {names.map((name, index) => (
        <View
          key={`${name}-${index}`}
          className="rounded-full border-2 border-card"
          style={{ marginLeft: index === 0 ? 0 : -8 }}
        >
          <Face
            name={name}
            size={24}
          />
        </View>
      ))}
    </View>
  );
}
