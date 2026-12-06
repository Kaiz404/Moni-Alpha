import { z } from 'zod';

import { currencyCodeSchema } from './money';

/** `me` is always the user. Others are keyed by a slug of their name, unique within one split. */
export const splitPersonSchema = z.object({
  key: z.string().min(1).max(64),
  name: z.string().trim().min(1).max(120),
});

export const ME = 'me';

export const splitItemSchema = z.object({
  label: z.string().trim().min(1).max(120),
  amountMinor: z.number().int().positive(),
  people: z.array(z.string()).min(1),
});

/** How one paid transaction is shared. */
export const splitSourceSchema = z.discriminatedUnion('method', [
  z.object({ transactionId: z.string().uuid(), method: z.literal('evenly'), people: z.array(z.string()).min(1) }),
  z.object({
    transactionId: z.string().uuid(),
    method: z.literal('amounts'),
    amounts: z.record(z.string(), z.number().int().nonnegative()),
  }),
  z.object({
    transactionId: z.string().uuid(),
    method: z.literal('items'),
    items: z.array(splitItemSchema).min(1),
    /** Tax, service charge, rounding and discounts: the bill total less the items, spread by what each had. */
    extrasMinor: z.number().int(),
  }),
]);

/** What the user decided. `planSplit` in `@repo/core` turns it into amounts. Stored on `splits.definition`. */
export const splitDefinitionSchema = z.object({
  currency: currencyCodeSchema,
  people: z.array(splitPersonSchema).min(2),
  sources: z.array(splitSourceSchema).min(1),
});

export type SplitPerson = z.infer<typeof splitPersonSchema>;
export type SplitItem = z.infer<typeof splitItemSchema>;
export type SplitSource = z.infer<typeof splitSourceSchema>;
export type SplitDefinition = z.infer<typeof splitDefinitionSchema>;

/** Minor units per person key. */
export type SplitShares = Record<string, number>;

export type SplitPlan = {
  perSource: { transactionId: string; totalMinor: number; shares: SplitShares }[];
  totals: SplitShares;
  myShareMinor: number;
};
