import { typedUnitMinor } from '../glossary';
import { ME, type SplitDefinition, type SplitPlan, type SplitShares, type SplitSource } from '@repo/types';

export type SplitRefusal = { error: string };

/**
 * Shares `total` among `weights` by size, each part rounded down to a whole `unit` (100 minor in yen, so
 * every share can be typed and repaid). What is left over goes to Me, or to the first person when Me has
 * no part. Rounding down leaves some over for a discount (a negative `total`) too, so no one loses more of
 * it than their weight's share and no part drops below zero.
 */
function spread(total: number, weights: SplitShares, unit: number): SplitShares {
  const keys = Object.keys(weights).filter((k) => weights[k]! > 0);
  const sum = keys.reduce((s, k) => s + weights[k]!, 0);
  const out: SplitShares = {};
  if (sum === 0 || keys.length === 0) return out;
  let given = 0;
  for (const k of keys) {
    const part = Math.floor((total * weights[k]!) / (sum * unit)) * unit;
    out[k] = part;
    given += part;
  }
  const rest = keys.includes(ME) ? ME : keys[0]!;
  out[rest] = out[rest]! + (total - given);
  return out;
}

function add(into: SplitShares, from: SplitShares) {
  for (const [k, v] of Object.entries(from)) into[k] = (into[k] ?? 0) + v;
}

function equalWeights(people: string[]): SplitShares {
  return Object.fromEntries(people.map((p) => [p, 1]));
}

function shareSource(source: SplitSource, totalMinor: number, unit: number): SplitShares | string {
  if (source.method === 'evenly') return spread(totalMinor, equalWeights(source.people), unit);
  if (source.method === 'amounts') {
    const sum = Object.values(source.amounts).reduce((s, v) => s + v, 0);
    if (sum !== totalMinor) return `amounts add up to ${sum}, the bill is ${totalMinor}`;
    return Object.fromEntries(Object.entries(source.amounts).filter(([, v]) => v !== 0));
  }
  const itemsSum = source.items.reduce((s, i) => s + i.amountMinor, 0);
  if (itemsSum + source.extrasMinor !== totalMinor)
    return `items and extras add up to ${itemsSum + source.extrasMinor}, the bill is ${totalMinor}`;
  const had: SplitShares = {};
  for (const item of source.items) add(had, spread(item.amountMinor, equalWeights(item.people), unit));
  const shares = { ...had };
  add(shares, spread(source.extrasMinor, had, unit));
  return shares;
}

/**
 * Turns what the user decided into amounts per person. `totals` is each source transaction's
 * amount in minor units. Every bill must be shared exactly, or the split is refused.
 */
export function planSplit(definition: SplitDefinition, totals: Record<string, number>): SplitPlan | SplitRefusal {
  const known = new Set(definition.people.map((p) => p.key));
  if (!known.has(ME)) return { error: 'Me is not in the split' };
  if (known.size !== definition.people.length) return { error: 'two people share a key' };
  const ids = new Set<string>();
  const perSource: SplitPlan['perSource'] = [];
  const all: SplitShares = {};
  for (const source of definition.sources) {
    if (ids.has(source.transactionId)) return { error: 'a bill is in the split twice' };
    ids.add(source.transactionId);
    const totalMinor = totals[source.transactionId];
    if (totalMinor === undefined || totalMinor <= 0) return { error: `no paid bill ${source.transactionId}` };
    const named =
      source.method === 'evenly' ? source.people
      : source.method === 'amounts' ? Object.keys(source.amounts)
      : source.items.flatMap((i) => i.people);
    const stranger = named.find((k) => !known.has(k));
    if (stranger) return { error: `${stranger} is not in the split` };
    const shares = shareSource(source, totalMinor, typedUnitMinor(definition.currency));
    if (typeof shares === 'string') return { error: shares };
    const below = Object.keys(shares).find((k) => shares[k]! < 0);
    if (below) return { error: `${definition.people.find((p) => p.key === below)!.name}'s share would be below zero` };
    perSource.push({ transactionId: source.transactionId, totalMinor, shares });
    add(all, shares);
  }
  return { perSource, totals: all, myShareMinor: all[ME] ?? 0 };
}

export function isSplitRefusal(plan: SplitPlan | SplitRefusal): plan is SplitRefusal {
  return 'error' in plan;
}
