# Autocapture by email and SMS

Research date: 2 December 2026. Read-only investigation. No code changed.

Question: can Moni capture transactions from the bank and e-wallet alerts that users already get by email and SMS, so autocapture reaches iOS and web users as well as Android users?

Legend: **[V]** verified against the linked source. **[I]** inferred, from general knowledge or from several weak sources. Treat [I] claims as hypotheses to check before you build on them.

## Verdict

1. **Build email forwarding next. It is the only channel that works on iOS, web and Android.** Give each user an inbound address (for example `u123@in.moni.app`), receive it with Cloudflare Email Routing and an Email Worker (inbound is free), and send the body to the existing `/extract` path. Moni already parses free alert text with `deepseek-v4.1-flash` at about $0.13 per 1,000 text calls, so the parser exists. The cost is setup friction: the user creates a Gmail filter on a computer, or changes the alert email in their bank's settings. Expect a minority of users to finish setup. Email adds the most in India (the email alert mandate is now universal), Indonesia (BCA), Singapore, Malaysia, the US and Mexico.
2. **Do not build direct Gmail API access yet.** Restricted scopes need a yearly third-party CASA assessment and Google review. The assessment is cheap in dollars (about $540 a year for Tier 2, unverified), but Moni would have to pass review every year, store data under Limited Use rules, and reach more people than forwarding does. Microsoft Graph is easier. IMAP with app passwords (iCloud, Yahoo) works but asks users for a password-like secret, which hurts trust. Revisit when forwarding has proven the parser and the demand.
3. **Do not request READ_SMS or RECEIVE_SMS.** Instead, let users link their SMS app (Google Messages, Samsung Messages) in the existing notification picker. Google Play allows "SMS-based money management" only as a case-by-case exception, and reviewers have rejected budgeting apps. The notification listener already receives the text of every SMS that the SMS app posts. A filter on the device must drop personal messages and OTPs before anything leaves the phone. SMS matters in India, Kenya (M-Pesa), Nigeria, and for card alerts in Malaysia, Thailand and the Philippines.
4. **On iOS, offer a Shortcuts "Message" automation as a power-user path.** It can post bank SMS text to Moni. It is fragile and needs manual setup, so it is not a primary channel.
5. **Keep LLM parsing, with a cheap template fast path.** An LLM handles any bank's wording in any language with no per-bank work. A per-sender template cache can skip the model for the top senders. Strip account numbers before the call.

## Market by channel

Push means the bank's own app notification, which Moni's Android listener already captures. "Default" means the alert is on without the user doing anything.

| Market | Push (bank app) | SMS | Email | Mandate | Notes |
|---|---|---|---|---|---|
| India | Common (UPI apps) | **Default** for transactions above ₹500 | **Default** for all electronic transactions where an email is registered | Yes. RBI final directions of 24 June 2026 require instant SMS above ₹500 and email for every electronic transaction [V draft text](https://www.rbi.org.in/scripts/bs_viewcontent.aspx?Id=4922), final version reported as RBI/2026-27/167, applying from 1 Jan 2027 [V secondary](https://taxguru.in/rbi/rbi-strengthens-customer-protection-revising-fraudulent-e-banking-rules-commercial-banks.html). The 2017 rule made SMS mandatory for all amounts [V](https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=13543) | Best email market. One forwarding filter covers every bank |
| Malaysia | **Default**, now the main channel | Card alerts, declining | Opt-in or default if email on file | BNM requires card transaction alerts; channel depends on what the customer set up [V HSBC MY](https://www.hsbc.com.my/debit-card/faq/) | CIMB stopped SMS transaction alerts on 17 May 2025 [V](https://www.lowyat.net/2025/351346/cimb-customers-to-no-longer-receive-sms-transaction-notifications/) |
| Singapore | **Default** | Opt-in | Opt-in | MAS E-Payments User Protection Guidelines require a notification for every e-payment above the threshold the user sets [V](https://www.mas.gov.sg/regulation/guidelines/e-payments-user-protection-guidelines) | Users pick SMS, email or push [V OCBC](https://www.ocbc.com/personal-banking/security/epayments-user-protection-guidelines.page) |
| Indonesia | **Default** (myBCA, Livin') | Paid, declining [I] | **Opt-in, rich**: BCA sends emails for transfers, bills, top-ups and QRIS [V](https://www.bca.co.id/en/informasi/edukatips/2026/04/15/09/53/mudahnya-mengatur-notifikasi-transaksi-email-di-mybca) | None found | BCA moved card alert emails to `kartukreditbca@bca.co.id` on 23 Oct 2026 [V](https://www.bca.co.id/id/informasi/news-and-features/2026/10/23/14/11/informasi-perubahan-alamat-email-resmi-notifikasi-kartu-kredit-bca). Sender allow-lists must expect such changes |
| Philippines | **Default** (GCash app inbox) | Credit cards: BPI subscribes every card for free [V](https://www.bpi.com.ph/personal/cards/credit-cards/bpi-alerts-for-online-transactions-terms-and-conditions) | Some banks [I] | Anti-scam rules move OTPs into apps [V secondary](https://www.gmanetwork.com/news/money/companies/972528/gcash-shifts-to-in-app-otps/story/) | GCash moved transaction SMS to its in-app inbox [V](https://help.gcash.com/hc/en-us/articles/10040298426137-Shift-of-SMS-messages-to-GCash-App-Inbox); Security Bank is phasing out SMS [V](https://help.securitybank.com/in-app-notifications-feature/will-i-still-receive-sms-and-email-notifications-) |
| Vietnam | **Default**, banks push users to it | Paid. Small amounts are no longer sent (Vietcombank below 50,000 VND) | Rare [I] | None found | Banks raised SMS fees to move users to app notifications [V](https://vietnamnews.vn/economy/1638688/banks-adjust-sms-banking-fees-encourage-switch-to-apps-for-notifications.html) |
| Thailand | **Default** (K PLUS, SCB Easy), plus free LINE alerts | Paid (KBank 199 baht a year) [V](https://www.kasikornbank.com/en/personal/digital-banking/sms/Pages/sms-alert.aspx) | Rare [I] | None found | SCB Connect sends free alerts over LINE [V](https://www.scb.co.th/en/personal-banking/digital-banking/scb-connect/alert-via-line.html). Android can link LINE; iOS cannot |
| Kenya | M-Pesa app | **Default**. M-Pesa texts both parties on every transaction, with code, amount and balance [V](https://safaricom.co.ke/main-mpesa/m-pesa-services/transactions) | No [I] | Operator practice, not a law [I] | SMS is the only universal channel |
| Nigeria | Bank apps | **Default**. CBN made SMS alerts compulsory (opt out only by indemnity) and capped them at ₦4 each from 1 May 2017 [V secondary](https://nationaldailyng.com/cbn-caps-transaction-alert-fees-to-n4-per-sms/) | Common, often alongside SMS [I] | Yes (CBN charges guide) | SMS and email both carry alerts |
| US | **Default** in modern apps | Opt-in | **Opt-in**, per alert type. Chase lets the user choose email, text or push per alert [V](https://www.chase.com/digital/alerts.html) | None for per-transaction alerts [I] | Some issuers will not send alerts to a second email, so forwarding is needed [V secondary](https://medium.com/@aixen/how-to-automate-expense-tracking-with-parser-75d35f34f31d) |
| UK | **Default** (Monzo, Starling, Revolut push only) | Barclays sends text alerts by default until the user enables push [V](https://barclays.co.uk/ways-to-bank/mobile-banking-services/alerts) | Rare for transactions [I] | None [I] | Open banking is the stronger route here (other lane) |
| EU | **Default** (N26, Revolut, bank apps) | Rare, sometimes paid [I] | Rare [I] | PSD2 has no per-transaction alert duty [I] | Push or open banking. Email and SMS add little |
| Brazil | **Default**. Itaú and Nubank push Pix and card alerts [V](https://tecnoblog.net/noticias/fim-do-push-no-itau-confira-a-explicacao-do-banco/) | Fallback for users without the app [V user comment, same source] | Receipts in app; email varies [I] | None found | Push first. Email and SMS add little |
| Mexico | **Default** (BBVA app alerts are push) [V](https://www.bbva.mx/personas/servicios-digitales/alertas-bancomer.html) | Opt-in | **Opt-in**. Banamex sends account and card alerts by email and SMS [V](https://www.banamex.com/es/personas/servicios_digitales/notificaciones.htm) | None found | Email works for Banamex users |
| Australia | **Default** (CommBank, NAB apps) [I] | Opt-in [I] | Rare [I] | None [I] | Push or CDR open banking. Email and SMS add little |

What the table shows: push dominates almost everywhere, and Android already captures it. Email is the one channel that also reaches iOS and web, and it carries alerts in India, Indonesia, Singapore, Malaysia, Nigeria, the US and Mexico. SMS stays essential only in India, Kenya and Nigeria, and for card alerts in Southeast Asia.

## Route 1: per-user forwarding address

### How the user sets it up

Two ways, from lowest friction:

1. **Bank alert email set straight to Moni.** If the bank lets the user add or change the alert email, they type `u123@in.moni.app` there. Nothing else is needed. Support varies by bank; Discover and PayPal are reported not to allow a second alert address [V secondary](https://medium.com/@aixen/how-to-automate-expense-tracking-with-parser-75d35f34f31d).
2. **Mail filter that forwards.**
   - **Gmail.** Add a forwarding address, confirm it, then create a filter with "Forward it". These steps work only in Gmail on a computer [V](https://support.google.com/mail/answer/10957?hl=en). The Gmail mobile app has no forwarding settings [I]. Google sends a verification message with a link to the destination address [V same source].
   - **Outlook.com.** A rule that forwards to an external address. New or low-reputation accounts may be blocked from forwarding until Microsoft trusts them [V forum](https://learn.microsoft.com/en-us/answers/questions/4586573/outlook-com-does-not-save-forward-settings). Microsoft 365 work tenants often block external forwarding by default [V](https://learn.microsoft.com/en-us/defender-office-365/outbound-spam-policies-external-email-forwarding).
   - **iCloud Mail.** Rules on iCloud.com can forward to another address [I].

### Can the Gmail verification be automated?

Partly. Gmail sends the verification message to the forwarding address, and that address is Moni's [V](https://developers.google.com/workspace/gmail/api/guides/forwarding_settings). Moni's inbound handler can recognise the message from `forwarding-noreply@google.com` and either open the confirmation link itself or show the confirmation code in the app [I: the link is documented; the code in the email and server-side clicking are common practice, not documented]. The user still has to add the address and create the filter in Gmail on a computer. The only way to skip the Gmail settings screens is the Gmail API `settings.forwardingAddresses` and `settings.filters` calls, which need the `gmail.settings.basic` scope [I: check the scope class before relying on it]. That brings back OAuth review, so it is no shortcut.

Moni can make the filter easy: publish one Gmail search string per market (for example `from:(alerts@hdfcbank.net OR ...)`) that the user pastes, and a desktop link that opens Gmail's filter screen [I].

### Inbound email services

| Service | Inbound cost | Fit |
|---|---|---|
| Cloudflare Email Routing + Email Worker | Inbound routing is free and unlimited. The Worker is billed as an ordinary Worker. Messages are limited to 25 MiB, and a domain has 200 routing rules, so use a catch-all address plus a Worker rather than one rule per user [V](https://developers.cloudflare.com/email-service/platform/pricing/), [V limits](https://developers.cloudflare.com/email-routing/limits/) | **Best.** A catch-all on `in.moni.app`. The Worker reads the address, parses MIME and posts the text to the Go backend |
| Amazon SES receiving | About $0.10 per 1,000 emails plus $0.09 per 1,000 incoming 256 KB chunks [V](https://aws.amazon.com/ses/pricing/) | Good if Moni moves to AWS |
| Postmark inbound | Paid plans from $15 a month for 10,000 emails. Sources disagree on which tier includes inbound [V secondary](https://klymentiev.com/blog/postmark-pricing) | Clean JSON webhook, but a monthly fee |
| SendGrid Inbound Parse | Included with a SendGrid account [I] | Works. SendGrid is otherwise not in Moni's stack |

Cost at Moni's scale [I, arithmetic]: 1,000 users × 60 alerts a month = 60,000 emails. Cloudflare costs about $0, and SES about $12. The LLM call at about $0.13 per 1,000 adds about $8.

### Risks

- **Spoofing.** Anyone who learns a user's address can send fake transactions. Accept mail only when SPF and DKIM pass for an allow-listed bank domain, or when Gmail's forwarding headers are present. Make addresses unguessable (random tokens, not `u123`) [I].
- **Privacy.** The inbound address receives whatever the user's filter sends. If the user forwards all mail, Moni receives personal mail. Drop non-allow-listed senders before parsing, and never store raw bodies longer than the queue needs [I].
- **Bank email formats are HTML.** Convert to text before the LLM call to cut tokens [I].

## Route 2: direct mailbox access

| Provider | What it takes | Verdict |
|---|---|---|
| Gmail API | `gmail.readonly` and `gmail.metadata` are restricted scopes. They require Google verification and, when data reaches a server, a security assessment by a Google-approved third party every 12 months [V](https://developers.google.com/identity/protocols/oauth2/production-readiness/restricted-scope-verification), [V](https://support.google.com/cloud/answer/13465431?hl=en). One report gives TAC Security's Tier 2 price as $540 a year [V forum, undated](https://groups.google.com/g/google-apps-script-community/c/wlibwqM0hlg). Limited Use rules forbid most data transfers and human access [V](https://developers.google.com/gmail/api/policy). Google tightened all this in 2018 after inbox-scanning apps sold data [V](https://developers.googleblog.com/2018/10/elevating-user-trust-in-our-api.html) | No, for now. The money is small; the yearly review, the Limited Use audit and the consent screen asking to "read all your email" cost more |
| Microsoft Graph (`Mail.Read`) | OAuth for personal and work accounts. Publisher verification is recommended; there is no CASA-style assessment for consumer accounts [I] | Easier than Gmail, but Outlook.com has a small consumer share outside the US and Europe [I] |
| iCloud Mail | IMAP only. The user creates an app-specific password [I] | Works. Asking for a password-like secret hurts trust |
| Yahoo Mail | OAuth for IMAP needs Yahoo's own approval and a commercial access agreement. Plain-password IMAP is going away; app passwords remain [V](https://developer.nylas.com/docs/provider-guides/yahoo-authentication/), [V](https://help.yahoo.com/kb/SLN36636.html) | Same trust problem as iCloud |

Apps that took these routes [I unless linked]:

- **Walnut (now axio), India.** Built entirely on SMS parsing and became the best-known name in it [V secondary, competitor blog](https://getfinny.app/blog/sms-expense-tracking-app). It survived the 2019 Play purge through the money-management exception [I].
- **Fold (India).** Uses the RBI Account Aggregator framework, not email [I].
- **Cleo and Emma (UK and US).** Use open banking and Plaid, not email [I].
- **Finma and Skwad.** Parse bank alert emails into transactions. Finma charges for it [V](https://apps.apple.com/us/app/-/id6446134557), [V](https://apps.apple.com/app/id6736993814).
- **YNAB power users.** Forward alerts through Zapier Email Parser or CloudMailin into YNAB [V](https://github.com/bradymholt/bank-alerts-to-ynab). This is the forwarding pattern working without any mailbox scope.
- **Unroll.me and Slice.** Read whole inboxes for receipts and sold the derived data. The backlash led to Google's 2018 restricted-scope rules [I].

## Route 3: SMS

### Android

- **Policy.** READ_SMS and RECEIVE_SMS are restricted to the default SMS app, except for listed cases approved one by one through the Permissions Declaration Form. "SMS-based money management, for example apps that track and manage budget" is one of those cases, as are SMS-based financial transactions such as UPI. Budgeting apps "may not exfiltrate or share non-financial or personal SMS history" [V](https://support.google.com/googleplay/android-developer/answer/10208820?hl=en). The July 2026 policy preview, effective 27 January 2027, changes only call-log verification and leaves these SMS cases in place [V](https://support.google.com/googleplay/android-developer/answer/17225965). Indian SMS trackers (Vrid, Needle) are live on Play with SMS access [V](https://play.google.com/store/apps/details?id=in.vrid), and at least one developer reports a rejection [V secondary](https://dev.to/zeta_byte/ive-been-working-on-a-personal-finance-app-called-finvantage-and-i-recently-hit-a-roadblock-4mjh). Review can take several weeks [V](https://support.google.com/googleplay/android-developer/answer/9047303).
- **Better route: the notification listener Moni already has.** Any installed app can be linked in the picker (`apps/mobile/lib/notifications/app-picker.ts`), and the filter already flattens MessagingStyle conversations (`notification-filter.core.js`). Linking Google Messages or Samsung Messages captures every SMS that shows a notification, without the SMS permission group [I: check on the phone that the text is complete and not cut short]. The gaps: no SMS history before setup, and no capture when the user mutes the conversation or the bank thread.
- **What has to change.** The SMS app carries personal messages. Before anything is queued, keep only messages whose sender looks like a bank (Indian DLT headers such as `VM-HDFCBK`, short codes, `MPESA`) and match the transaction keyword filter. The existing OTP filter must run first [I].
- **Is SMS a useful complement?** Yes, in India, Kenya and Nigeria, and for card alerts in Malaysia, Thailand and the Philippines. Elsewhere push already covers it, and SMS adds duplicates, which the `same_purchase` matcher would need to fold [I].

### iOS

iOS gives apps no SMS access. A Shortcuts personal automation with the Message trigger can match keywords such as "debited" and run without asking [V](https://support.apple.com/guide/shortcuts/apdfbdbd7123/), and then post the text to a Moni endpoint. Users report that iOS updates reset "Run Immediately" and that Low Power Mode delays runs [V vendor blog](https://getfinny.app/blog/ios-shortcuts-automations-flaky-fix). Offer it as a guided extra, not a main channel.

## Parsing: LLM versus templates

- **Moni already uses an LLM.** Notification text goes to `deepseek/deepseek-v4.1-flash-1017` on the Go backend (`apps/backend/internal/llm/models.go`, `apps/backend/internal/extract/`), at about $0.13 per 1,000 text calls (owner memo, 20 Nov 2026). Email and SMS text can use the same endpoint and the same queue (`docs/AI.md`).
- **Accuracy [I].** Alert text is short and formulaic, so a small model extracts amount, currency, merchant and direction reliably. Measure it on the eval set in `docs/research/ai-evals-2026-11.md`, with email and SMS cases added. Templates are exact for known senders, but every bank and every format change needs upkeep, and there are thousands of senders worldwide.
- **Cost [I].** 60 alerts per user a month costs about $0.008 per user a month at the current price. A per-sender regex cache, learned from LLM output that the user approved, can remove most calls for the top 20 senders per market. Any cheaper model in the shortlist (glm-5.3-flash, gemma-4-26b-a4b-it) fits under the owner's ceiling.
- **Privacy [I].** Mask account and card numbers and drop balances before the model call, keep the ZDR host, and parse email HTML to text. Personal SMS and personal email must never reach the backend; filter on the device for SMS, and at the Worker for email.

## Open checks

- Confirm the final RBI text and its start date on rbi.org.in (only TaxGuru reproduces the final version).
- Test on the phone whether Google Messages notifications carry the full SMS body for long bank messages.
- Confirm the scope class of `gmail.settings.basic` and whether Gmail's verification email contains a code.
- Check Australian and EU banks for email alerts. Nothing was verified for those rows.
