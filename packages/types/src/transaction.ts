import { z } from 'zod';
import { currencyCodeSchema, positiveMinorAmountSchema } from './money';

// Transaction type enum
export const transactionTypeSchema = z.enum(['income', 'expense', 'transfer']);

/** How a ledger row was captured. Rows written before sources existed have none: show them as manual. */
export const transactionSourceSchema = z.enum([
  'manual',
  'voice',
  'moni',
  'notification',
  'camera',
]);

/** The bank alert a notification capture came from: its text as sent, and the amount Moni read from it. */
export const transactionAlertSchema = z.object({
  text: z.string().max(1000),
  amountMinor: positiveMinorAmountSchema,
  currency: currencyCodeSchema,
  /** The delivery this alert came from, so a redelivered notification is recognised. */
  key: z.string().optional(),
  /** The capture log entry it came from. */
  captureId: z.string().optional(),
});
export type TransactionAlert = z.infer<typeof transactionAlertSchema>;

/** One priced line of a scanned receipt, kept so the bill can be split by item. */
export const receiptLineSchema = z.object({
  name: z.string().trim().min(1).max(120),
  /** The printed quantity; null when the receipt prints none. */
  quantity: z.number().positive().nullable(),
  /** The line's total price as printed. */
  amountMinor: positiveMinorAmountSchema,
});

/**
 * What a scanned receipt printed, stored on its transaction as `metadata.receipt` (#208). Amounts are
 * in the transaction's currency. `linesMatchTotal` is false when lines + tax + service charge -
 * discount is far from the receipt's total, so a split from these lines needs checking. The
 * transaction's own amount stays what was paid; `totalMinor` is what the receipt says, and may differ.
 */
export const receiptDetailsSchema = z.object({
  lines: z.array(receiptLineSchema).max(60),
  /** The total the receipt prints. */
  totalMinor: positiveMinorAmountSchema,
  subtotalMinor: positiveMinorAmountSchema.nullable(),
  taxMinor: positiveMinorAmountSchema.nullable(),
  serviceChargeMinor: positiveMinorAmountSchema.nullable(),
  discountMinor: positiveMinorAmountSchema.nullable(),
  linesMatchTotal: z.boolean(),
});
export type ReceiptLine = z.infer<typeof receiptLineSchema>;
export type ReceiptDetails = z.infer<typeof receiptDetailsSchema>;

// Transaction metadata schema
export const transactionMetadataSchema = z
  .object({
    ai_suggested: z.boolean().optional(),
    ai_confidence: z.number().min(0).max(1).optional(),
    tags: z.array(z.string()).optional(),
    source: transactionSourceSchema.optional(),
    /** A wallet balance fix; always paired with analysisExcluded. */
    kind: z.literal('balance_correction').optional(),
    alert: transactionAlertSchema.optional(),
    receipt: receiptDetailsSchema.optional(),
  })
  .passthrough(); // Allow additional properties for future use

const isBalanceCorrectionExcluded = (data: {
  analysisExcluded?: boolean;
  metadata?: { kind?: 'balance_correction' };
}) => data.metadata?.kind !== 'balance_correction' || data.analysisExcluded === true;
const balanceCorrectionExcludedError = {
  message: 'A balance correction must be excluded from analysis',
  path: ['analysisExcluded'],
};

// Transaction schema
export const transactionSchema = z
  .object({
    id: z.string().uuid(),
    userId: z.string().uuid(),
    walletId: z.string().uuid(),
    amountMinor: positiveMinorAmountSchema,
    /** Immutable snapshot of the source wallet currency. */
    currency: currencyCodeSchema,
    type: transactionTypeSchema,
    categoryId: z.string().uuid().nullable(),

    // Transfer fields
    transferToWalletId: z.string().uuid().nullable(),
    linkedTransactionId: z.string().uuid().nullable(),
    /** Cash movement is real, but should not be treated as personal spending. */
    analysisExcluded: z.boolean(),
    debtActivityId: z.string().uuid().nullable(),

    // Details
    description: z.string().max(500).nullable(),
    merchant: z.string().max(200).nullable(),
    notes: z.string().max(1000).nullable(),

    // Temporal
    transactionDate: z.string().datetime(),

    // Location
    locationLatitude: z.number().min(-90).max(90).nullable(),
    locationLongitude: z.number().min(-180).max(180).nullable(),
    locationName: z.string().max(200).nullable(),
    /** Google place ID, kept indefinitely (exempt from Google's caching limits). */
    placeId: z.string().min(1).max(300).nullable(),
    /** When the coordinates came from Google; null for the user's own. Google's must be refreshed or dropped within 30 days. */
    placeCoordsAt: z.string().datetime({ offset: true }).nullable(),

    // Receipt
    /** The photo's path in the private `receipts` bucket; rows from before #72 hold its public URL. */
    receiptImageUrl: z.string().min(1).nullable(),

    // Metadata
    metadata: transactionMetadataSchema,

    // Timestamps
    createdAt: z.string().datetime(),
    updatedAt: z.string().datetime(),
  })
  .refine(isBalanceCorrectionExcluded, balanceCorrectionExcludedError);

// Create transaction schema
export const createTransactionSchema = z
  .object({
    walletId: z.string().uuid(),
    amountMinor: positiveMinorAmountSchema,
    type: transactionTypeSchema,
    analysisExcluded: z.boolean().optional(),
    debtActivityId: z.string().uuid().optional().nullable(),
    categoryId: z.string().uuid().optional().nullable(),
    transferToWalletId: z.string().uuid().optional().nullable(),
    description: z.string().max(500).optional().nullable(),
    merchant: z.string().max(200).optional().nullable(),
    notes: z.string().max(1000).optional().nullable(),
    transactionDate: z.string().datetime().optional(),
    locationLatitude: z.number().min(-90).max(90).optional().nullable(),
    locationLongitude: z.number().min(-180).max(180).optional().nullable(),
    locationName: z.string().max(200).optional().nullable(),
    placeId: z.string().min(1).max(300).optional().nullable(),
    placeCoordsAt: z.string().datetime({ offset: true }).optional().nullable(),
    tagIds: z.array(z.string().uuid()).optional(),
    metadata: transactionMetadataSchema.optional(),
  })
  .refine((data) => data.type !== 'transfer' || data.transferToWalletId, {
    message: 'Transfer must have target wallet',
    path: ['transferToWalletId'],
  })
  .refine(isBalanceCorrectionExcluded, balanceCorrectionExcludedError);

// Update transaction schema
export const updateTransactionSchema = z
  .object({
    walletId: z.string().uuid().optional(),
    amountMinor: positiveMinorAmountSchema.optional(),
    type: transactionTypeSchema.optional(),
    analysisExcluded: z.boolean().optional(),
    categoryId: z.string().uuid().optional().nullable(),
    transferToWalletId: z.string().uuid().optional().nullable(),
    description: z.string().max(500).optional().nullable(),
    merchant: z.string().max(200).optional().nullable(),
    notes: z.string().max(1000).optional().nullable(),
    transactionDate: z.string().datetime().optional(),
    locationLatitude: z.number().min(-90).max(90).optional().nullable(),
    locationLongitude: z.number().min(-180).max(180).optional().nullable(),
    locationName: z.string().max(200).optional().nullable(),
    placeId: z.string().min(1).max(300).optional().nullable(),
    placeCoordsAt: z.string().datetime({ offset: true }).optional().nullable(),
    tagIds: z.array(z.string().uuid()).optional(),
  })
  .refine((data) => data.type !== 'transfer' || data.transferToWalletId, {
    message: 'Transfer must have target wallet',
    path: ['transferToWalletId'],
  });

// Type inference
export type TransactionType = z.infer<typeof transactionTypeSchema>;
export type TransactionSource = z.infer<typeof transactionSourceSchema>;
export type TransactionMetadata = z.infer<typeof transactionMetadataSchema>;
export type Transaction = z.infer<typeof transactionSchema>;
export type CreateTransaction = z.infer<typeof createTransactionSchema>;
export type UpdateTransaction = z.infer<typeof updateTransactionSchema>;
