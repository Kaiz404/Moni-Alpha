import { View } from 'react-native';

import { Text } from '@/components/ui/text';
import type { TestId } from '@/lib/test-ids';

/**
 * "RM1,116.20" as Budget draws it: the symbol and the cents at 40% of the digits, raised by a
 * tenth of their size. `text` is a formatted amount; `className` colours all three parts. The
 * caller's own label carries it for a screen reader.
 */
export function SplitAmount({
  testID,
  text,
  size,
  className,
}: {
  testID?: TestId;
  text: string;
  size: number;
  className: string;
}) {
  const parts = /^([^\d]*)([\d,]+)(\.\d+)?$/.exec(text);
  const small = Math.round(size * 0.4);
  const raised = Math.round(size * 0.1);
  const quiet = { fontSize: small, lineHeight: small, marginTop: raised };
  return (
    <View
      testID={testID}
      className="flex-row items-start"
    >
      {parts ? (
        <>
          <Text
            className={`font-display-bold ${className}`}
            style={[quiet, { marginRight: 2 }]}
          >
            {parts[1]}
          </Text>
          <Text
            className={`font-display-bold ${className}`}
            style={{ fontSize: size, lineHeight: size, letterSpacing: -0.035 * size, fontVariant: ['tabular-nums'] }}
          >
            {parts[2]}
          </Text>
          {parts[3] ? (
            <Text
              className={`font-display-bold ${className}`}
              style={quiet}
            >
              {parts[3]}
            </Text>
          ) : null}
        </>
      ) : (
        <Text
          className={`font-display-bold ${className}`}
          style={{ fontSize: size, lineHeight: size }}
        >
          {text}
        </Text>
      )}
    </View>
  );
}
