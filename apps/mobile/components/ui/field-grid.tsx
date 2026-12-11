import { Fragment, type ReactNode } from 'react';
import { View } from 'react-native';

/** A field in the grid. `name` is the field's own name, such as `category` or `wallet`. */
export type GridField = { name: string; node: ReactNode };

export type FieldRow<T> = readonly [T] | readonly [T, T];

/**
 * The fields' rows, as FL-Fields option D draws them (owner, 11 Dec 2026): the category takes a
 * row of its own, so its name fits at full size, and the rest pair up in order, with one left over
 * taking a row of its own.
 */
export function fieldRows<T extends { name: string }>(fields: readonly T[]): FieldRow<T>[] {
  const rows: FieldRow<T>[] = [];
  let half: T | null = null;
  for (const field of fields) {
    const wide = field.name === 'category';
    if (half && !wide) {
      rows.push([half, field]);
      half = null;
      continue;
    }
    if (half) {
      rows.push([half]);
      half = null;
    }
    if (wide) rows.push([field]);
    else half = field;
  }
  if (half) rows.push([half]);
  return rows;
}

/** The rows of `fieldRows`, 8 apart. Each field's node fills its share of the row (`flex-1`). */
export function FieldGrid({ fields }: { fields: readonly GridField[] }) {
  return (
    <>
      {fieldRows(fields).map((row) => (
        <View key={row.map((field) => field.name).join('+')} className="flex-row gap-2">
          {row.map((field) => (
            <Fragment key={field.name}>{field.node}</Fragment>
          ))}
        </View>
      ))}
    </>
  );
}
