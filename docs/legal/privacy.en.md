---
updated: 2026-12-15
---

# Privacy policy

What MoniCat collects, why, where it is kept, who helps us run it, and how you can see, export or delete it. MoniCat is a budgeting app. It never moves your money and never sells your data.

## Who we are {#who}

MoniCat is run by {{legalEntity}}, an individual developer at {{postalAddress}}. In this policy, "MoniCat", "we" and "us" mean {{legalEntity}}. "You" means the person who uses MoniCat.

We decide how your personal data is used, so we are its data controller. This policy covers the MoniCat app for Android, the MoniCat web app and this website. It is written to meet Malaysia's Personal Data Protection Act 2010, the EU and UK General Data Protection Regulation, and US state privacy laws.

## What we collect {#collect}

### Your account

- Your name, email address and password. Our database provider stores the password in a scrambled form that we cannot read.
- If you sign in with Google, the name and email address Google gives us.
- We do not ask for your date of birth. MoniCat used to ask for a birth month and year at sign-up, so an older account may still hold them. We no longer collect them and do not use them.

### The money records you keep

- Wallets and their balances, transactions, categories, tags, budgets, debts, bills, merchant names you set and the rules you make, such as "Don't ask about similar".
- Notes and receipt photos you add to a transaction.

### Captures

- The text of payment alerts from the apps you link, when you allow MoniCat to read notifications. Section 3 explains this.
- Receipt photos you scan, and what you type or say to add a transaction.
- What Moni's AI read from each capture, and whether you approved it or marked it "Not mine".

### Location and places

- Where your phone is when you add a transaction and when Moni captures a payment alert, if you allow location access. On Android, MoniCat also asks for location access in the background, so it can note where you were when a payment alert arrives while MoniCat is closed. It records a location only for a transaction or a captured alert. It does not track where you go. You can turn location off for each wallet's alerts, or deny it in Android settings.
- The shop or place you pick for a transaction.

### Settings and choices

- Your main currency, time zone, theme and the voice you pick for Moni chat.
- Choices you made about Moni's AI under an earlier version of the app, kept as a record.
- Your progress through MoniCat's first-run guide: which steps you reached, when, on which device type, and whether you finished or skipped the bank alerts and battery steps. We use it to pick up the guide where you left it, and to see where people stop so we can make it better.

### Subscriptions

- If you subscribe: your plan, whether it is in a free trial, active or ended, its renewal dates, and the purchase details Google Play gives for it, linked to your MoniCat account ID. Google Play handles the payment. We never see your card or bank details. Our [terms](/terms) explain subscriptions.

### Crash reports and the reports you send

- Crash and error reports from the app and the website, and a short record of each payment alert Moni reads. Section 5 explains what they hold.
- What you write in Report a problem or Report this answer, with details the app adds. Section 5 explains this too.

### Technical data

- Your device's IP address and browser or app details reach our providers' servers when you connect. Google Cloud keeps a log of each request to Moni's AI gateway, with that address, those details and the time, but not what you sent.
- When you sign in to the web app with a QR code, we keep a scrambled form of the browser's network address and a label such as "Chrome on Windows". We delete it when the code is used. An unused request expires after 10 minutes and is deleted after that.

### What stays on your phone

- Moni chat conversations and the capture log are stored on your phone, not in our database. The one exception is an answer you report, as section 5 explains.
- The list of apps on your phone, which MoniCat shows so you can pick the apps to link.

MoniCat never asks for your bank password or card number, and never connects to your bank account. Giving us your account details is needed to use MoniCat. The app always sends crash reports (section 5), and what you capture goes to Moni's AI (section 4). Everything else is your choice.

## Notifications on your phone {#notifications}

On Android, Moni can read payment alerts so you do not have to type them in. This only starts after you read what it does in the app and turn on notification access in Android settings.

- Android lets MoniCat see every notification on your phone. Moni checks them on your phone and keeps only alerts from the apps you link, such as your bank or e-wallet, that look like a payment.
- One-time codes, such as a TAC or OTP, never leave your phone.
- The alerts Moni keeps go to Moni's AI to read the payment. They are then saved in MoniCat's cloud database with your account.

You can turn notification access off at any time in Android settings.

## Moni's AI {#ai}

Moni's AI turns a payment alert, a receipt photo or a sentence into a transaction, and answers your questions in Moni chat. Moni's AI is part of every MoniCat account. When you create an account or sign in, you agree to these uses. If you don't want Moni's AI, you can delete your account at any time.

For each use, MoniCat sends:

- Payment alerts: the text of the alert.
- Say it: what you type, or the words you say.
- Scan a receipt: the receipt photo.
- Moni chat: your message, any photo you send, and totals your phone works out from your records, such as spending this month. When Moni needs more to answer, your phone looks it up and sends only what the question needs: totals, or a short list of the matching transactions (at most 20 at a time) with their date, amount, merchant, category, wallet, note and receipt lines, the names of the people you split a bill with, your debts (who, how much and when they're due) and your bills. It never sends your whole list of transactions.
- With each capture: the names and types of your wallets and any account hint you saved for them, so the AI can pick the right one.

Your words for Say it are turned into text on your phone when it can do that. Otherwise your phone's speech service does it.

Moni's AI gateway runs on Google Cloud and stores nothing you send. It passes the request to OpenRouter, an AI service in the US, which sends it to an AI model provider. We only allow providers that do not keep the request and do not train on it. {{aiNoRetention}}.

To keep the AI working, the gateway sends a record of each request to Langfuse, an AI monitoring service. The record holds your account ID, the kind of request, the name of the app a payment alert came from, how long it took, its cost and any error. It does not hold what you sent or what the AI answered.

The AI suggests. You approve. A capture waits in Review until you approve it or mark it "Not mine". The exception is a payment that matches what you have filed many times before, or a transfer between your own wallets. Moni adds those itself and marks them, and you can undo or edit them.

You can always add transactions by hand.

## Crash reports and the reports you send {#reports}

### Crash and capture reports

The Android app and the website send crash and error reports to Sentry, a service that collects them for us. This is on for everyone, because it is how we find and fix faults, such as payment alerts that fail to become transactions.

- A crash, freeze or error report holds the error and where in the code it happened, the app version, your device model and system version, an ID that Sentry makes for each installation, and your MoniCat account ID. On the website, it holds the error, the page's path, your browser's name and your account ID.
- For each payment alert Moni reads, the app sends a short record: the result (for example added, waiting for review or failed), how long each step took, the name of the bank or e-wallet app, and whether MoniCat was open or in the background.
- If you tell Moni it missed a transaction, the app sends only the name of that bank or e-wallet app.

These reports never hold amounts, merchant or wallet names, the text of an alert, what you say to Moni chat, or your location. The app removes amounts and quoted words from error messages before they are sent. Sentry does not store your IP address.

### Report a problem and Report this answer

You can send us a report from Profile or Settings with Report a problem, and about any Moni chat answer with Report this answer. We keep:

- What you write. For Report this answer, the answer, the question it answered and the reason you pick.
- Details the app adds by itself: the app version and build, your system version, phone model, the screen you were on, and the ID of the last error report your device sent.
- On Android, also: whether notification access and the battery exemption are on, the names of the bank and e-wallet apps you linked with the time each last sent a capture, and how many captures are waiting. Never amounts, merchants, wallets or alert text.

We read reports to answer you and fix the problem. They are stored with your account and deleted with it.

## Why we use your data {#why}

We use your data only for these purposes:

- To run MoniCat for you: keep your records, sync them between your phone and the web, and show your budgets, charts and bills. The legal basis is our contract with you.
- To read captures with AI, which is part of the service you signed up for. The legal basis is performing our contract with you.
- To read notifications and use your location. The legal basis is your consent, which you can withdraw in Android settings.
- To sign you in and keep your account safe. The legal basis is our contract with you and our legitimate interest in security.
- To find and fix crashes and failed captures, and to improve the first-run guide. The legal basis is our legitimate interest in a working app. You can object to this, as section 10 explains.
- To manage your subscription. The legal basis is our contract with you.
- To answer your reports and messages.
- To meet our legal duties.

We do not use your data for advertising, and we do not use it to train AI models. If we ever want to use your data for something new, we will tell you first and ask for your consent where the law requires it.

## Where your data is kept and who helps us {#where}

Your account and records are stored with Supabase, in {{dataRegion}}. These providers process data for us, only on our instructions:

| Provider | What it does | Where |
| --- | --- | --- |
| Supabase | Database, sign-in, receipt photo storage, and the reports you send | {{dataRegion}} |
| Google Cloud (Cloud Run) | Runs Moni's AI gateway. It has no database. It keeps request logs, not what you send. | Thailand |
| OpenRouter | Passes AI requests to an AI model provider | United States |
| AI model providers, through OpenRouter | Read the request and send back the answer, under zero data retention | Several countries |
| Langfuse | Monitors the AI gateway: which requests ran, how long they took and their errors, with your account ID. Not what you send. | Japan |
| Sentry (Functional Software, Inc.) | Crash, error and capture reports from the app and the website | Germany (EU) |
| RevenueCat | Keeps track of your subscription status from Google Play | United States |
| Google Maps Platform | Shop search and maps. MoniCat sends the words you search and where you are, to show places nearby. | Several countries |
| Vercel | Hosts this website and the web app | Singapore |
| Google Sign-In | Signs you in, if you choose Sign in with Google | Several countries |

Google Sign-In also works under Google's own privacy policy. If you subscribe, Google Play sells and bills the subscription as its own service, under Google's privacy policy. We do not share your data with anyone else, except when the law requires it.

## Sending data to other countries {#transfers}

Your data leaves your country, because the providers above work from other countries. This includes Singapore, Thailand, Japan, Germany, the United States and the countries of the AI model providers. Some of these countries do not have the same data protection laws as yours.

We protect your data when it moves:

- Each provider is bound by a data processing agreement with us. Where EU or UK law applies, these include the Standard Contractual Clauses.
- Data travels encrypted.
- We send only what each task needs.

We transfer your data because it is needed to give you the service you asked for. This includes Moni's AI, which is part of every account.

## How long we keep it {#retention}

- We keep your account and records for as long as you have a MoniCat account.
- When you delete something in MoniCat, such as a transaction or a wallet, MoniCat hides it everywhere. The record stays in our database, marked as deleted, until you delete your account.
- Captures you have reviewed stay in Recently reviewed for 30 days. After 90 days, the MoniCat app on your phone marks them as deleted. Like other deleted records, they stay in our database until you delete your account.
- A transaction made from a payment alert keeps the text of that alert.
- Receipt photos stay until you delete your account, even if you delete the transaction.
- Reports you send and your first-run guide progress stay until you delete your account.
- RevenueCat keeps your subscription record for {{subscriptionRetention}}. Google Play keeps its own purchase records under Google's privacy policy.
- Map coordinates from Google are refreshed or removed when they are 30 days old, the next time you open the Android app. The place's ID stays.
- The AI gateway, OpenRouter and the AI model providers keep nothing you send after they answer.
- Google Cloud keeps the AI gateway's request logs for {{requestLogRetention}}. Sentry keeps crash and capture reports for 30 days. Vercel keeps the website's request logs for at most 30 days.
- Langfuse keeps its monitoring records, which hold your account ID but nothing you sent, for {{traceRetention}}.
- When you delete your account, your data in our database goes at once. Copies in backups and in the service logs of Supabase, Google Cloud, Sentry and Vercel are gone within {{backupRetention}}.

## Your rights {#rights}

You can:

- See your data. Most of it is in the app. For a full copy, contact us.
- Correct it. You can edit your records in the app, or ask us.
- Get a copy you can take elsewhere. Profile › Export data on your phone, or Settings › Import and export on the web, makes a CSV file of your wallets, categories, budgets, debts, debt payments and transactions.
- Delete it. Section 11 explains how.
- Withdraw your consent. Turn notification access and location off in Android settings. To stop Moni's AI, delete your account. Withdrawing does not undo what happened before.
- Object to or ask us to limit how we use your data, including crash reports.
- Ask us how your data has been used and who received it.

These rights apply wherever you live. If you live in a US state with its own privacy law, section 15 adds how to appeal.

To use a right, email {{supportEmail}} or use Report a problem in the app. We will answer within the time the law sets. We may need to check that the request comes from you.

You can also complain to a data protection authority. In Malaysia, this is the Personal Data Protection Department (Jabatan Perlindungan Data Peribadi, JPDP). In the EU, it is the authority in your country. In the UK, it is the Information Commissioner's Office (ICO). We would like the chance to fix the problem first, so please contact us.

## Deleting your account {#delete}

You can delete your account and all its data at any time:

- In the Android app: Profile › Delete your account.
- In the web app: Settings › Delete your account.
- Without the app: go to [Delete your account](/delete-account) on this website.

This deletes your transactions, wallets, balances, budgets, debts, rules, merchant names, captures and the alert text stored in our database, your receipt photos, the reports you sent, your settings and first-run guide progress, and your sign-in on every device. It happens at once and cannot be undone. Copies in backups and in the service logs of Supabase, Google Cloud, Sentry and Vercel are gone within {{backupRetention}}. Section 9 lists what Langfuse, RevenueCat and Google Play keep. Export a copy first if you want to keep your records.

Deleting your account does not cancel a Google Play subscription. Cancel it in Google Play first, as our [terms](/terms) explain.

Moni chat history and the capture log are on your phone. Uninstall MoniCat to remove them.

## Security and data breaches {#security}

We protect your data with these measures:

- Data is encrypted when it travels and when it is stored.
- Each account can read only its own records. The database enforces this.
- The AI gateway stores nothing you send and does not log the content of your requests.
- Crash reports are cleaned on your device before they are sent.

No system is perfectly secure. If a data breach is likely to cause you significant harm, we will report it to the data protection authority as the law requires. In Malaysia and the EU, that is within 72 hours. We will also tell you without undue delay, and in Malaysia within 7 days of telling the authority, and say what happened and what you can do. We keep a record of every breach.

## Age {#age}

MoniCat is for people aged 13 or older. We do not ask for your date of birth. If you are under 18, ask a parent or guardian before you use MoniCat. If we learn that someone under 13 has an account, we will delete it and its data.

## No selling, no ads {#selling}

We do not sell your personal data and we do not share it for advertising. MoniCat has no ads and no advertising or analytics trackers. Sentry, the crash reporting service in section 5, is not used to track you.

The website and web app use only the cookies needed to keep you signed in. They need no consent. If we ever add other cookies, we will ask you first.

## US state privacy rights {#us-states}

Some US states, such as California, Connecticut, Colorado and Virginia, give their residents privacy rights by law. MoniCat gives these rights to every US user, whatever state you live in.

- What we collect is in section 2, why we use it in section 6, and who processes it for us in section 7.
- You can ask to know what data we hold about you, get a copy, correct it and delete it, as section 10 explains.
- We do not sell your personal data, share it for targeted advertising, or use it for profiling that leads to legal or similarly significant decisions about you. There is nothing to opt out of.
- MoniCat treats your precise location as sensitive data. MoniCat records it only after you allow location access in MoniCat and in Android, and you can turn it off at any time. MoniCat does not ask for other sensitive data, such as health data, and never asks for your bank login or card number.
- We will not charge you more or give you a worse service because you use these rights.

To make a request, email {{supportEmail}} or use Report a problem in the app. Someone you authorise can ask for you, with your signed permission. We answer within 45 days. If we need more time, we tell you why, and we can extend this by up to 45 more days where the law allows. We may need to check that the request comes from you.

If we turn down your request, you can appeal. Reply to our answer, or email {{supportEmail}} with "Appeal" in the subject. We decide within 60 days and tell you why. If you still disagree, you can complain to your state's attorney general.

## Changes to this policy {#changes}

If we change this policy, we will post the new version here with its date. If a change affects how we use your data, we will tell you in the app or by email before it takes effect, and ask for your consent again where the law requires it.

## Contact us {#contact}

For questions about this policy or your data, contact {{legalEntity}}. {{legalEntity}} is also MoniCat's data protection officer.

- Email: {{supportEmail}}
- In the app: Report a problem, in Profile on your phone or in Settings on the web.
- Post: {{postalAddress}}

We reply to support requests within 3 business days.
