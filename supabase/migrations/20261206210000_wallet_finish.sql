-- A wallet card's finish (Customisation, owner 6 Dec 2026): soft, plain, glow, grain, stripes, dots,
-- shine or holo, drawn over the wallet's colour on Home and its page band. Additive; like
-- card_style_id the list lives in the clients (@repo/design walletFinishIds), so a new finish ships
-- without a migration and an unknown one draws as soft.
ALTER TABLE wallets
  ADD COLUMN finish TEXT NOT NULL DEFAULT 'soft';

COMMENT ON COLUMN wallets.finish IS
  'Id of a wallet card finish from @repo/design walletFinishIds; unknown ids draw as soft';
