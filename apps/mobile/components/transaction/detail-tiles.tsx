import { transactionSourceSchema, type TransactionSource } from '@repo/types';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { MoniGlyph } from '@/components/brand/mascot';
import { FieldGrid } from '@/components/ui/field-grid';
import {
  IconSymbol,
  type IconSymbolName,
} from '@/components/ui/icon-symbol';
import { FieldTile } from '@/components/ui/picker-field';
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
  const spoken = `${tile.label}, ${tile.spoken ?? tile.value}`;
  return (
    <FieldTile
      label={tile.label}
      value={tile.value}
      leading={tile.bubble}
      glyph={
        tile.icon === 'moni' ? (
          <MoniGlyph size={18} color={tokens.foreground} />
        ) : tile.icon ? (
          <IconSymbol name={tile.icon} size={18} color={tokens.foreground} />
        ) : undefined
      }
      surface={pick ? 'sand' : 'paper'}
      chevron={tile.action ? (pick ? 'chevron-down' : 'chevron-right') : undefined}
      className="flex-1"
      accessibilityLabel={tile.action ? `${spoken}. ${pick ? 'Change' : 'Open'}` : spoken}
      press={
        tile.action
          ? { testID: tid('txn', 'tile', tile.name), onPress: tile.action.onPress }
          : undefined
      }
    />
  );
}

export function DetailTiles({ tiles }: { tiles: [Tile, Tile, Tile, Tile] }) {
  return (
    <View className="gap-2">
      <FieldGrid fields={tiles.map((tile) => ({ name: tile.name, node: <DetailTile tile={tile} /> }))} />
    </View>
  );
}

export function sourceIcon(source: TransactionSource): TileIcon {
  return SOURCES[source].icon;
}
