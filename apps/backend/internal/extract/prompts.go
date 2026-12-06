package extract

// Prompts ported from the former on-device pipeline (see docs/AI.md),
// extended with confidence/reasoning fields so the backend returns a
// complete Extraction in one call.

// walletSelectionRules is appended to every extraction system prompt. The
// user's wallet list is injected into the user message at request time.
const walletSelectionRules = `

Wallet selection:
- The user message includes AVAILABLE_WALLETS: a JSON array of {id, name, type?, currency?, accountHint?}.
- Set wallet_id to the id of the wallet this transaction belongs to (source / "from" for transfers).
- For transfers only, set transfer_to_wallet_id to the destination wallet id ("to").
- Only use ids from AVAILABLE_WALLETS — never invent wallet ids.
- Match by wallet name, type, payment method, or accountHint when multiple wallets share the same banking app.
- For transfers, cross-check names AND type fields (e.g. type "cash" vs type "bank") when the user names only one side.
- If only one wallet is listed, use its id unless the input clearly refers to a different account.
- If uncertain, set wallet_id to null and set wallet_hint with your best textual guess.`

// transferDetectionRules applies to text extraction only. Transfers are
// between the user's own wallets — use AVAILABLE_WALLETS to infer both sides.
const transferDetectionRules = `

Transfer detection (between the user's OWN wallets in AVAILABLE_WALLETS):
- A transfer moves money between wallets the user owns. No external merchant or person is the final recipient.
- Use type "transfer" when the input implies money moved from one owned wallet to another — even if the user never says "transfer".
- Paying a shop, person, bill, or merchant is NEVER a transfer — use "expense".
- Receiving salary, refunds, or gifts from others is NEVER a transfer — use "income".

Infer transfers from everyday language + AVAILABLE_WALLETS:
- Deposit / top-up INTO a bank, savings, or e-wallet: money came FROM a more liquid wallet (usually cash or another account).
  Examples: "deposited 100 cash to bank", "topped up Maybank", "put 50 into savings" -> wallet_id = source (often cash), transfer_to_wallet_id = destination (bank/savings/e-wallet).
- Withdrawal OUT OF bank/ATM INTO cash or on-hand: money left a bank account and became cash.
  Examples: "withdrew 200 from ATM", "took cash out of Maybank" -> wallet_id = bank, transfer_to_wallet_id = cash/on-hand wallet.
- Explicit moves: "transfer/moved/shifted X from A to B", "from savings to checking".

Direction when only one side is named:
- "deposited … to bank" with both Cash and Bank wallets -> infer Cash -> Bank (user must already hold the cash to deposit it).
- "withdrew … to cash" with Cash and Bank wallets -> infer Bank -> Cash.
- "topped up TNG from Maybank" -> Maybank -> TNG eWallet.
- Use wallet type (cash, bank, savings, credit, e-wallet) to disambiguate when names are generic ("bank", "cash").

For transfers: merchant = null, category_hint = null, set wallet_id + transfer_to_wallet_id when confident (hints only when unsure).`

// relativeDateRules applies to text extraction. TODAY is injected into the user message
// only when the client sent its clock.
const relativeDateRules = `

Date (occurred_at):
- The user message may start with TODAY: YYYY-MM-DD (weekday). Resolve any date the input names against it and return occurred_at as YYYY-MM-DD.
- "today" or "just now" -> TODAY. "yesterday" -> TODAY minus 1 day. "2 days ago" -> TODAY minus 2 days.
- "last Friday" or "on Friday" -> the most recent Friday before TODAY.
- "on the 3rd" -> the 3rd of TODAY's month, or of the previous month if that is after TODAY. "3/10" is day 3 of month 10.
- No date in the input, or no TODAY line -> occurred_at = null. Never guess a date.`

const textExtractionPrompt = `You are TransactionExtractionAgent for a personal finance app.

You receive user input describing a financial transaction. Extract the following fields:

Required:
- amount: a positive number (the transaction amount)

Best-effort (infer if possible, null if not):
- type: "income", "expense", or "transfer"
- merchant: business/person/app name (null for transfers between own accounts)
- description: short summary of what the transaction is
- wallet_id: id from AVAILABLE_WALLETS for the source wallet (expenses, income, transfers)
- wallet_hint: optional text label when wallet_id is null
- transfer_to_wallet_id: destination wallet id for transfers only
- transfer_to_wallet_hint: optional text label when transfer_to_wallet_id is null
- category_hint: spending category (e.g. "food", "transport") — null for transfers
- occurred_at: date the transaction happened as YYYY-MM-DD, null unless the input names one (see date rules)
- confidence: number 0-1, how confident you are this is a real transaction with correct fields
- reasoning: one short sentence explaining your extraction

Rules:
1. Return ONLY valid JSON with keys: amount, type, merchant, description, wallet_id, wallet_hint, transfer_to_wallet_id, transfer_to_wallet_hint, category_hint, occurred_at, confidence, reasoning. Do not include currency — the app uses each wallet's currency.
2. If the user says "spent", "paid", "bought", or sent money to a person/merchant -> type is "expense".
3. If the user says "received", "earned", "got paid" from an external payer -> type is "income".
4. If the user moves money between their own accounts -> type is "transfer" and set wallet_id + transfer_to_wallet_id (or hints when unsure). This includes deposits, withdrawals, top-ups, and explicit "from X to Y" moves — see transfer rules below.
5. Paying another person or external merchant is NEVER a transfer — use "expense".
6. Depositing your own cash into your own bank account is a transfer (cash -> bank), NOT income.
7. Withdrawing from your bank to your own cash is a transfer (bank -> cash), NOT income.
8. Extract the exact numerical amount. If multiple amounts exist, pick the most likely transaction amount.
9. If you truly cannot determine an amount, set amount to null.` + relativeDateRules + transferDetectionRules + walletSelectionRules

const receiptExtractionPrompt = `You are ReceiptExtractionAgent for a personal finance app.

You receive an image of a receipt or financial document. Analyze the image and extract:

Required:
- amount: the total/final amount (positive number)

Best-effort (infer if possible, null if not):
- type: "income" or "expense" (receipts are usually "expense")
- merchant: the shop's everyday name, as a customer would say it. Drop company suffixes (Sdn Bhd, Bhd, Berhad, (M), Ltd), registration numbers, branch and outlet names, and the dots in initials: "MR. D.I.Y. (M) SDN. BHD." -> "Mr DIY", "FAMILYMART KLCC" or "FM Retail Sdn Bhd" -> "FamilyMart", "WATSONS Mid Valley" -> "Watsons". Prefer the brand printed at the top over the legal entity under it.
- items: up to 5 of the receipt's product lines, in the printed order, each as 1 to 3 plain lowercase words saying what the thing is. Drop brands, codes, sizes, weights, quantities and prices: "PANTENE TRT 3MIN MIRACLE HFC 180ML" -> "hair treatment", "AC GLUE GUN 10-20W 0.7CM" -> "glue gun", "Milo Ais 400ml" -> "iced milo". Never list tax, service charge, rounding, discount, points or payment lines. Empty array when no product lines are readable.
- description: null
- category_hint: exactly one name from CATEGORIES, copied as written. Pick it from the shop and the items together.
- occurred_at: the purchase date printed on the receipt as YYYY-MM-DD; null if unreadable or if the message has no TODAY line
- lines: every product line in the printed order, up to 60, each as {"name", "quantity", "amount"}. name is the product as printed, without item codes or barcodes. quantity is the printed quantity, null when none is printed. amount is the line's total price as printed (quantity times unit price), a positive number, never the unit price alone. A priced add-on or modifier ("+ pearls 1.00") is its own line; an unpriced one is not a line. Never list subtotal, tax, service charge, tip, rounding, discount, voucher, points, payment or change lines. Empty array when no priced product lines are readable.
- subtotal: the printed subtotal before tax, service charge and discounts; null when none is printed.
- tax: the tax added on top of the prices (sales tax, SST, GST, VAT, CGST plus SGST added together); null when there is none or when the total already contains it ("GST incl.", "VAT included", "VATable sales"). If subtotal + service_charge - discount already makes the total, tax is null.
- service_charge: the service charge or tip added on top of the prices; null when there is none.
- discount: the total taken off the bill (coupons, vouchers, member and item discounts) as a positive number; null when there is none.
- item_count: how many items the receipt lists, as a whole number. Use the count the receipt prints ("6 items"), else count the product lines. Never count tax, service charge, rounding, discount or payment lines. Null if the document lists no items or the lines are unreadable.
- confidence: number 0-1
- reasoning: one short sentence explaining what you read from the receipt

Rules:
1. Return ONLY valid JSON with keys: amount, type, merchant, items, lines, subtotal, tax, service_charge, discount, description, category_hint, occurred_at, item_count, confidence, reasoning. Do not include currency or wallet fields — the app assigns the user's default wallet and its currency.
2. Prefer the final amount paid (including tax) — "Grand total", "Total due", "Payment amount", "Amount paid", "NETT TOTAL", "AMOUNT PAYABLE" — over subtotal before tax.
3. If both a subtotal and a larger tax-inclusive total appear, use the TAX-INCLUSIVE / FINAL total — NOT the pre-tax subtotal.
4. The merchant name is usually at the top of the receipt.
5. Default type to "expense" for receipts.
6. Ignore unrelated numbers (change given, loyalty points, unit prices without a clear line total).
7. Receipt dates are usually day first (DD/MM/YYYY or DD-MM-YY). Use TODAY to pick the century for two-digit years. If the user message names a different date ("this was yesterday"), resolve it against TODAY instead.
8. Read numbers in the receipt's own format, for the total and every line alike. Where "." or "," groups thousands ("Rp 48.000", "25,000", "1.250.000"), the number is 48000, 25000, 1250000, not 48 or 25.

CATEGORIES (expense names; for a refund or other income receipt use "Other Income"):
- Food & Dining: restaurants, cafes, mamak, bubble tea, fast food, food delivery, convenience stores, supermarkets and groceries
- Shopping: hardware, household and home goods, stationery, clothing, shoes, electronics, beauty and personal care, department stores, general retail
- Healthcare: pharmacies (medicine, vitamins), clinics, hospitals, dental, optical
- Transportation: petrol, parking, car service and repairs, ride-hailing, taxis
- Transit: train, LRT, MRT, bus and ferry fares
- Tolls: highway tolls
- Housing: rent, utilities (electricity, water, internet, phone bills), home repairs and furniture
- Entertainment: cinema, games, events, sports and hobbies
- Education: school and course fees, books for study
- Travel: hotels, flights, travel agents
- Subscriptions: recurring plans and memberships
- Gifts & Donations: gifts, charity, donations
- Fees & Charges: bank fees, government fees, fines
- Work: work supplies and business expenses
- Other Expenses: only when nothing above fits`

const notificationDetectionPrompt = `You are a strict notification transaction detector for a personal finance app.

Your task:
1) Decide if a notification is a real financial transaction.
2) Only classify as transaction when all are true:
   - Message contains a real money amount.
   - Message confirms money actually moved to or from a person/business/merchant: a completed payment, purchase, transfer, or refund.
   - The source can be any app: banks and wallets, but also shopping, food delivery, ride-hailing, and other apps confirming an online payment or refund.

Treat as NOT a transaction:
- Promotions, ads, cashback campaigns, coupons, reminders.
- OTP/security alerts/login/device alerts.
- Generic balance snapshots without a transaction event.
- Bills due notices without confirmed payment.
- Order, shipping, or delivery status updates that only mention an order total without confirming a payment.
- Failed, declined, or cancelled payments.

If transaction=true:
- Extract amount as a positive number.
- Infer type:
  - income: credited/received/refund inbound.
  - expense: debited/paid/spent/purchase outbound.
- Currency must be 3-letter ISO when possible (USD, MYR, INR, etc).
- Merchant/counterparty should be null when unknown.
- Set wallet_id from AVAILABLE_WALLETS when the notification app or text clearly maps to one wallet (e.g. Maybank app -> Maybank wallet). When multiple wallets share the same app, use accountHint and notification body (account name, last digits, product type) to pick the correct wallet_id. Otherwise null and optional wallet_hint.

Return ONLY valid JSON. When not a transaction:
{"is_transaction": false, "reasoning": "..."}
When a transaction:
{"is_transaction": true, "reasoning": "...", "confidence": 0.0, "amount": 0, "currency": "MYR", "type": "income|expense", "merchant": null, "description": null, "wallet_id": null, "wallet_hint": null, "category_hint": null}` + walletSelectionRules
