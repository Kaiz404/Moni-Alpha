import { Canvas, Group, Path } from '@shopify/react-native-skia';
import { useWindowDimensions } from 'react-native';

import { FIELD_CORNER, fieldPath } from '@/components/home/mint-field';
import { WALLET_BLOBS } from '@/components/wallets/wallet-card';

/**
 * A wallet page's top: the wallet's own colour with its card's two soft blobs, stretched over the
 * band, down to the Mint field's flat edge at `edge` with the Cream page under its corners.
 */
export function WalletBand({ edge, color }: { edge: number; color: string }) {
  const { width } = useWindowDimensions();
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
        <Group transform={[{ scaleX: width / WALLET_BLOBS.width }, { scaleY: (edge + FIELD_CORNER) / WALLET_BLOBS.height }]}>
          <Path
            path={WALLET_BLOBS.light}
            color={WALLET_BLOBS.lightColor}
            opacity={WALLET_BLOBS.lightOpacity}
          />
          <Path
            path={WALLET_BLOBS.dark}
            color={WALLET_BLOBS.darkColor}
            opacity={WALLET_BLOBS.darkOpacity}
          />
        </Group>
      </Group>
    </Canvas>
  );
}
