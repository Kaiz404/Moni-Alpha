import { transactionSourceSchema, type TransactionSource } from '@repo/types';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { MoniGlyph } from '@/components/brand/mascot';
import {
  IconSymbol,
  type IconSymbolName,
} from '@/components/ui/icon-symbol';
import { Press } from '@/components/ui/press';
import { FieldValue, Text } from '@/components/ui/text';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { tid } from '@/lib/test-ids';

/** `moni` is Moni's cat head; the rest are icon names. */
type TileIcon = IconSymbolName | 'moni';

const SOURCES: Record<TransactionSource, { label: string; icon: TileIcon }> = {
  manual: { label: 'Manual', icon: 'pencil-outline' },
  voice: { label: 'Voice', icon: 'microphone-outline' },
  moni: { label: 'Moni', icon: 'moni' },
  notification: { label: 'Notification', icon: 'bell-outline' },
  camera: { label: 'Camera', icon: 'camera-outline' },
};

/** `metadata.source` of a synced row; rows from before sources existed read as Manual. */
export function transactionSource(metadata: unknown): TransactionSource {
  let value = metadata;
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value);
    } catch {
      value = null;
    }
  }
  const source =
    value && typeof value === 'object' ? (value as { source?: unknown }).source : undefined;
  return transactionSourceSchema.safeParse(source).data ?? 'manual';
}

export function sourceLabel(source: TransactionSource): string {
  return SOURCES[source].label;
}

export type Tile = {
  name: string;
  label: string;
  value: string;
  /** What the screen reader hears when `value` is shortened: the full wallet name (V2A-TxnDetail). */
  spoken?: string;
  icon?: TileIcon;
  /** The category's or wallet's own 32 bubble, leading the label and value as on Type it. */
  bubble?: ReactNode;
  /** `pick` opens a picker sheet (Sand, chevron down); `link` opens a page (Paper, chevron right). */
  action: { kind: 'pick' | 'link'; onPress: () => void } | null;
};

function DetailTile({ tile }: { tile: Tile }) {
  const tokens = useThemeTokens();
  const pick = tile.action?.kind === 'pick';
  const body = (
    <>
      {tile.bubble}
      <View className="min-w-0 flex-1 gap-0.5">
        <Text variant="meta" className="text-muted">
          {tile.label}
        </Text>
        <View className="flex-row items-center gap-1.5">
          {tile.icon === 'moni' ? (
            <MoniGlyph size={18} color={tokens.foreground} />
          ) : tile.icon ? (
            <IconSymbol name={tile.icon} size={18} color={tokens.foreground} />
          ) : null}
          <FieldValue variant="rowTitle" className="min-w-0 flex-shrink text-foreground">
            {tile.value}
          </FieldValue>
        </View>
      </View>
      {tile.action ? (
        <IconSymbol
          name={pick ? 'chevron-down' : 'chevron-right'}
          size={18}
          color={tokens.ink2}
        />
      ) : null}
    </>
  );
  const className = `min-h-[64px] flex-1 flex-row items-center gap-2.5 rounded-field py-2 ${tile.bubble ? 'pl-2.5' : 'pl-3.5'} pr-3 ${pick ? 'bg-sand' : 'bg-card'}`;
  return tile.action ? (
    <Press
      testID={tid('txn', 'tile', tile.name)}
      accessibilityLabel={`${tile.label}, ${tile.spoken ?? tile.value}. ${pick ? 'Change' : 'Open'}`}
      onPress={tile.action.onPress}
      pressedClassName={pick ? 'bg-hairline' : 'bg-sand-light'}
      className={className}
    >
      {body}
    </Press>
  ) : (
    <View className={className} accessibilityLabel={`${tile.label}, ${tile.spoken ?? tile.value}`}>
      {body}
    </View>
  );
}

export function DetailTiles({ tiles }: { tiles: [Tile, Tile, Tile, Tile] }) {
  return (
    <View className="gap-2">
      <View className="flex-row gap-2">
        <DetailTile tile={tiles[0]} />
        <DetailTile tile={tiles[1]} />
      </View>
      <View className="flex-row gap-2">
        <DetailTile tile={tiles[2]} />
        <DetailTile tile={tiles[3]} />
      </View>
    </View>
  );
}

export function sourceIcon(source: TransactionSource): TileIcon {
  return SOURCES[source].icon;
}
