'use client';

import { Select } from '@/components/controls/select';
import { Glyph } from '@/components/ledger/glyph';

/**
 * A period capsule with its menu (tokens.md § Home field and hero, Today dropdown): `field` is the hero's
 * on the Mint field, `sand` the Spent by category card's. The menu opens under its right edge.
 */
export function PeriodPicker<T extends string>({
  label,
  value,
  options,
  onChange,
  tone,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  tone: 'field' | 'sand';
}) {
  const chosen = options.find((option) => option.value === value);
  return (
    <Select label={label} value={value} options={options} onChange={onChange} className={`period-pick period-pick-${tone}`} align="end" listClassName="period-menu">
      <span className="select-value">{chosen?.label}</span>
      <Glyph name="menu-down" size={tone === 'field' ? 20 : 18} />
    </Select>
  );
}
