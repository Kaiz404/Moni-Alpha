import { Canvas, Group, Path } from '@shopify/react-native-skia';
import { useWindowDimensions } from 'react-native';
import { DEFAULT_WALLET_FINISH, walletFinishes, type WalletFinish } from '@repo/design';

import { FIELD_CORNER, fieldPath } from '@/components/home/home-field';
import { FinishArt } from '@/components/wallets/finish-art';
import { useMotionClock } from '@/lib/theme/motion-clock';

/**
 * A wallet page's top: the wallet's own colour with its card's finish stretched over the band, down
 * to the field's flat edge at `edge` with the Cream page under its corners. A moving finish runs only
 * while `running` (the page has focus).
 */
export function WalletBand({
  edge,
  color,
  finish = DEFAULT_WALLET_FINISH,
  running,
}: {
  edge: number;
  color: string;
  /** Soft until the wallet has loaded. */
  finish?: WalletFinish;
  running: boolean;
}) {
  const { width } = useWindowDimensions();
  const clock = useMotionClock(running && walletFinishes[finish].moving);
  const path = fieldPath(width, edge);
  return (
    <Canvas
      pointerEvents="none"
      style={{ position: 'absolute', left: 0, top: 0, width, height: edge + FIELD_CORNER }}
    >
      <Path
        path={path}
        color={color}
      />
      <Group clip={path}>
        <FinishArt
          finish={finish}
          color={color}
          width={width}
          height={edge + FIELD_CORNER}
          clock={clock}
        />
      </Group>
    </Canvas>
  );
}
