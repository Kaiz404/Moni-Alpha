import { Keyboard, View } from 'react-native';

import { Press } from '@/components/ui/press';
import { PickRail } from '@/components/wallets/pick-rail';
import { WALLET_TINT_CLASS } from '@/components/wallets/wallet-icon';
import { WALLET_CARD_STYLES } from '@/constants/wallet-card-styles';
import { PICKABLE_WALLET_COLOURS, pickedWalletColour } from '@repo/core';
import { tid } from '@/lib/test-ids';

type Props = {
  value: string;
  onChange: (cardStyleId: string) => void;
};

/** CU-EW A: Colour, one side-scrolling row of 34 circles in the tint each colour puts on the card, the pick ringed in Ink. */
export function WalletColourSwatches({ value, onChange }: Props) {
  const picked = pickedWalletColour(value);
  const styles = WALLET_CARD_STYLES.filter((style) => PICKABLE_WALLET_COLOURS.some((colour) => colour.id === style.id));
  return (
    <PickRail
      label="Colour"
      gap={2}
      selected={styles.findIndex((style) => style.id === picked)}
    >
      {styles.map((style) => {
        const selected = style.id === picked;
        return (
          <Press
            key={style.id}
            testID={tid('wallet', 'colour', style.id)}
            accessibilityRole="radio"
            accessibilityLabel={style.label}
            accessibilityState={{ selected }}
            pressedClassName=""
            className="h-11 w-11 items-center justify-center"
            onPress={() => {
              Keyboard.dismiss();
              onChange(style.id);
            }}
          >
            <View
              className={`h-11 w-11 items-center justify-center rounded-full border-[2.5px] ${selected ? 'border-foreground' : 'border-transparent'}`}
            >
              <View className={`h-[34px] w-[34px] rounded-full ${WALLET_TINT_CLASS[style.tint]}`} />
            </View>
          </Press>
        );
      })}
    </PickRail>
  );
}
