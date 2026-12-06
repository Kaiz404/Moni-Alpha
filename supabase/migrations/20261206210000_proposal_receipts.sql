-- The lines a scanned receipt capture read (#215). Approve copies them to the transaction's
-- metadata.receipt; attaching the capture to a bank alert's payment puts them there instead. Additive:
-- until it is pushed the app probes the column and keeps a capture's lines off the row.
ALTER TABLE public.proposed_transactions
  ADD COLUMN IF NOT EXISTS receipt JSONB;

COMMENT ON COLUMN public.proposed_transactions.receipt IS 'Receipt lines read from the photo (receiptDetailsSchema in @repo/types), in minor units. Null for alerts and typed captures.';
