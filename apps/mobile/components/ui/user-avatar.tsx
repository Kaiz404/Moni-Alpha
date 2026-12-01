import { Image } from 'expo-image';
import { useState } from 'react';
import { View } from 'react-native';
import { useUniwind } from 'uniwind';

import { Text } from '@/components/ui/text';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { withAlpha } from '@/lib/theme/glyph-on';

const LOOKS = {
  header: { box: 'h-11 w-11 rounded-[16px]', radius: 16, text: 'text-[18px] leading-[22px]' },
  profile: { box: 'h-14 w-14 rounded-[20px]', radius: 20, text: 'text-[24px] leading-[28px]' },
} as const;

/** The account's photo in its Mint rounded square, or its initial when there is none or it fails. */
export function UserAvatar({
  initial,
  photoUrl,
  size,
  onField = false,
}: {
  initial: string;
  photoUrl: string | null;
  size: keyof typeof LOOKS;
  /** On Home's Mint field: a quiet tile of the field's text colour with the initial in it. */
  onField?: boolean;
}) {
  const tokens = useThemeTokens();
  const dark = useUniwind().theme === 'dark';
  const look = LOOKS[size];
  const [failed, setFailed] = useState<string | null>(null);
  const photo = photoUrl && failed !== photoUrl ? photoUrl : null;
  return (
    <View
      className={`items-center justify-center overflow-hidden ${onField ? '' : 'bg-mint'} ${look.box}`}
      style={onField ? { backgroundColor: withAlpha(tokens.onField, dark ? 0.1 : 0.14) } : undefined}
    >
      {photo ? (
        <Image
          accessibilityIgnoresInvertColors
          source={{ uri: photo }}
          contentFit="cover"
          transition={150}
          cachePolicy="disk"
          onError={() => setFailed(photo)}
          style={{ width: '100%', height: '100%', borderRadius: look.radius }}
        />
      ) : (
        <Text className={`font-display-bold ${onField ? 'text-on-field' : 'text-on-category'} ${look.text}`}>{initial}</Text>
      )}
    </View>
  );
}
