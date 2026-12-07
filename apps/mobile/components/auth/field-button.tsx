import { BRAND_COLORS } from '@/components/brand/mascot-art.generated';
import { Press } from '@/components/ui/press';
import { Text } from '@/components/ui/text';
import type { TestId } from '@/lib/test-ids';

type FieldButtonProps = {
  testID: TestId;
  label: string;
  onPress: () => void;
};

const HEIGHT = 56;

/**
 * The cream capsule on the Mint field (OB5-01), where the Ink primary would sit dark on dark. Ink
 * text in both themes, since the field's cream does not flip.
 */
export function FieldButton({ testID, label, onPress }: FieldButtonProps) {
  return (
    <Press
      testID={testID}
      onPress={onPress}
      accessibilityLabel={label}
      radius={{ rest: HEIGHT / 2, pressed: 16 }}
      className="items-center justify-center bg-on-field px-[26px]"
      pressedClassName="bg-on-field-2"
      style={{ height: HEIGHT }}
    >
      <Text
        className="text-[15px] leading-[21px] font-display-semibold"
        style={{ color: BRAND_COLORS.ink }}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Press>
  );
}
