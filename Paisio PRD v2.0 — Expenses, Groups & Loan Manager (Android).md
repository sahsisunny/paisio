# Paisio — Product Requirements Document v2.0

**Local-first personal finance, shared expenses and loan manager for Android** · Version 2.0 · 7 December 2026 · Author: Sunny · Status: build-ready draft (supersedes v1.0)

> **Product promise:** One private, beautiful place to record your money, split costs with people, and stay on top of every loan, EMI and amount owed. It works without internet, never holds your data hostage, and automates entry only where the platform and store policies genuinely allow it.

## 0. How to read this document

### 0.1 Priority legend

Every requirement carries exactly one priority tag.

| Tag | Meaning | Timing |
| --- | --- | --- |
| **P0** | Must ship in v1.0 | Public launch |
| **P1** | Ships in v1.1 to v1.3 | Roughly the first 6 months after launch |
| **P2** | Planned for v2.0 | Year 2 |
| **P3** | Horizon, exploratory | Years 3 to 4; the v1.0 architecture must not block it |

### 0.2 Requirement IDs

Requirement IDs use an area prefix: ONB onboarding, LED ledger, ACC accounts and cards, GRP groups, LON loans and debts, CAP capture, DUP duplicate protection, BUD budgets/recurring/goals, ANA analytics, BAK backup/import/export, SEC security and privacy, NTF notifications, SET settings, UXR user experience, ACS accessibility, I18 localisation, PRF performance, FUT future-proofing.

### 0.3 What changed from v1.0

1. **Loan and debt management is now a first-class module** (borrowed loans, money lent, EMI schedules, prepayment, credit cards, reminders, dashboards).
2. **Scope is one Android app.** Web dashboard, iOS companion, a hosted sync server and automated email backup are removed from the committed scope. The architecture stays ready for them (section 21).
3. **SMS capture is demoted to an optional tier.** The policy was re-checked and is less certain than v1.0 assumed (section 6). The product must be complete and valuable without it.
4. **Dedupe bug fixed.** v1.0 keyed message fingerprints with a Keystore secret that cannot survive a restore or phone change. The secret now travels inside the encrypted backup (section 13).
5. **Priorities redefined** so P0 genuinely means the first release, and an explicit MVP is defined (section 7).
6. **Open decisions closed** (section 3), including the group analytics default.
7. **App lock and recurring items moved to P0; credit cards expanded.**
8. **Full design system and UX specification** added for a modern, easy-to-use app (section 8).
9. **Future-proofing plan** for a 2 to 4 year lifespan added (section 21).
10. **India-specific details** added: lakh/crore number grouping, UPI and other payment rails, informal interest quoted per month, and data-protection review.
11. Data model, accounting rules, analytics definitions, QA plan and release checklist updated for loans and net worth.

## 1. Executive summary

Build one modern Android app that combines:

1. **Personal ledger:** income, expenses, transfers, refunds, accounts, cash, cards, categories, tags, notes, receipts.
2. **Loan and debt manager:** loans you owe (home, car, personal, education, gold, BNPL, card EMI), money you lent to people, credit-card dues, EMI schedules, prepayments, reminders and payoff projections.
3. **Group expense splitting:** trips, flatmates, couples, families and events with equal, exact, percentage and share splits, balances and settlements.
4. **Fast capture:** a natural-language quick-add bar, share-sheet capture, file import, optional notification capture, and optional SMS capture where policy allows. Everything detected is proposed for review, never silently posted.
5. **Duplicate protection:** the same financial event arriving through several sources produces one ledger entry; ambiguous matches are reviewed.
6. **Local-first storage and portable backups:** encrypted database, encrypted backup files, Google Drive backup, open JSON and CSV export, tested restore.
7. **Insights:** cash flow, categories, budgets, net worth, debt payoff, group balances; every number explainable.

The interface must feel calm, fast and modern. Most actions take two or three taps. Advanced controls exist but stay out of the way (section 8).

### 1.1 The product truth

Expense tracking, SMS parsing, group splitting and loan calculators each already exist in other apps. This PRD does **not** claim any of them is unique. The opportunity is execution:

- Expenses, groups and loans share **one consistent ledger** with explicit accounting rules, so principal repayments are never counted as spending, settlements are never counted as purchases, and one event is never counted twice.
- The app remains useful **offline, without an account, with no record limits.**
- Automation is **explainable and conservative**: every proposed item shows its source and reason.
- Backups are **encrypted, versioned and proven by restore tests.**
- The data format is **open and documented**, so users can always leave.
- The design is **built to last**: versioned schemas, replaceable parser packs, policy-resilient capture tiers.

Validate these bets through user interviews and hands-on competitor testing before launch. Do not claim "no similar app exists".

## 2. Vision, positioning and principles

### 2.1 Vision

Make personal money, shared costs and borrowing calm and effortless. A user should be able to record a payment, understand it, split it, track what they owe and are owed, and recover their whole financial history on a new phone without depending on a vendor account.

### 2.2 Positioning statement

For people in India who manage everyday spending, shared costs and loans from a phone, Paisio is a local-first money companion that keeps expenses, group splits and loans in one trustworthy ledger. Unlike apps that handle only group debts, only budgets, or only EMI calculators, Paisio connects them, keeps data private and portable, and does not monetise financial data.

### 2.3 Product principles

1. **Local first, not offline-only.** The on-device database is the working source of truth; backup and any future sync extend it.
2. **Easy first, powerful on request.** Simple mode is the default; advanced controls appear through progressive disclosure.
3. **No data hostage-taking.** Full export and restore are always free and available.
4. **Privacy by default.** Raw message contents stay on the device and never go to a server, analytics tool or AI model.
5. **Confirm before money moves.** Detected items are proposals. Nothing alters balances silently by default.
6. **Count every event exactly once.** Each rupee has one meaning: spending, income, transfer, principal, interest, settlement or loan movement.
7. **Explain every number.** Any total can be tapped to reveal the transactions and rules behind it.
8. **Honest automation.** The app states clearly when a feature is active, blocked, unavailable or waiting.
9. **No artificial limits.** No product-imposed caps on records, accounts, categories, groups, loans or exports. Device and provider limits still apply, and the app says so.
10. **Built to last.** Choices favour long-term stability: open formats, versioned migrations, replaceable parsing rules, modular code.
11. **Respectful by design.** Reminders about money owed are never shaming, and the app never exposes a person's debts to others.

## 3. Decisions locked in v2.0

| # | Topic | Decision | Rationale |
| --- | --- | --- | --- |
| 1 | Name | **Paisio** is the working name. Trademark, domain and Play Store availability must be checked before launch. | A working title is not a clearance. |
| 2 | Platform | **Android only** for the committed scope. Recommended minimum Android 8.0 (API 26); confirm with Play Console device-share data at build time. Target the latest API level Play requires. | One excellent app beats several thin ones. Play requires periodic target-level upgrades, so budget one upgrade cycle per year. |
| 3 | Stack | **Kotlin + Jetpack Compose + Room/SQLite with SQLCipher-compatible encryption + WorkManager.** The domain layer (money, splits, loan maths, parsers) is pure Kotlin with no Android imports. | Native access to notifications, files and background work; a pure domain layer keeps iOS or desktop reuse possible later. |
| 4 | Group analytics default | **"My share"** is the default personal-spending view. "Cash paid" is shown as a secondary figure and can be switched. | Matches what the user actually spent; reimbursements are not income. |
| 5 | Attachments in backup | Selectable per backup. Included by default in manual backups, excluded by default from scheduled Drive backups. UI shows the size impact. | Protects quota and privacy while keeping choice. |
| 6 | Email backup | Manual encrypted share-sheet flow only. Automated email is removed from scope. | Avoids OAuth scope and verification burden. |
| 7 | Sync | No hosted sync in the committed scope. The ledger is **sync-ready** (change events, device ID, hybrid logical timestamps). | Keeps v1.0 shippable; keeps the door open. |
| 8 | Monetisation | No ads, no sale or sharing of financial data, no caps on core features, no loan or credit upsell. Revenue model to be decided before launch. Recommended: free core plus an optional supporter purchase; any future hosted sync could be a separate optional paid service. | Trust is the product. |
| 9 | Languages | English and Hindi at launch; all strings externalised for more. | Matches the primary market. |
| 10 | Currency | INR base at launch with proper lakh/crore grouping. Schema stores currency on every amount; conversion is P2. | Avoids a rewrite later. |
| 11 | Loans | **Tracking and planning only.** The app never lends money, arranges credit, scores users or refers loan products. | Keeps the product outside lending regulation and aligned with user trust. Obtain legal review. |
| 12 | Contacts | Use the Android **system contact picker** (no broad contacts permission) or manual names. | Google is introducing a Contacts Permission policy from 27 January 2027. |
| 13 | Telemetry | None by default. Opt-in, redacted crash and diagnostic reports only. | Privacy principle. |
| 14 | Backup passphrase | No recovery backdoor. An optional printable recovery key is P1. | A backdoor weakens encryption. |
| 15 | SMS capture | Optional and gated by a policy check. If Google Play does not approve it, the product ships without it. Any alternative-channel build with SMS must follow identical privacy rules and is decided after Play review. | Product must not depend on a restricted permission. |

## 4. Goals, non-goals and success measures

### 4.1 Goals

- Track income, expenses, transfers, refunds and account balances accurately.
- Track every loan and debt, with correct principal/interest accounting and reliable reminders.
- Split group costs fairly and settle debts transparently.
- Reduce typing through quick-add, share-sheet capture and optional automatic detection.
- Never double-count a financial event.
- Make backup, restore and export dependable and understandable.
- Work fully offline for all personal features.
- Stay usable and maintainable for at least 4 years.

### 4.2 Non-goals

- Collecting bank credentials, UPI PINs, card numbers or OTPs.
- Initiating payments or transfers of any kind.
- Acting as a lender, loan marketplace or loan broker; credit scoring; investment advice; sale of financial products.
- Reading WhatsApp, private chats or email inboxes.
- Tax filing, GST invoicing or full accounting/ERP.
- Web, iOS, desktop or hosted sync as part of the committed scope.
- Real-time collaboration between devices.
- An AI assistant that receives raw SMS or notification text.
- Guaranteeing exact-time background execution on every device.

### 4.3 Success measures

| Area | Metric | Target |
| --- | --- | --- |
| Activation | New users who finish onboarding and log a first entry | At least 80% |
| Speed | Median time for a simple expense | Under 10 seconds |
| Speed | Quick-add sentence to saved entry | Under 6 seconds |
| Loans | Time to add a standard EMI loan with full schedule | Under 60 seconds |
| Loans | Generated schedule vs lender statement on test loans | Within 1 minor-unit tolerance per installment per documented method, and principal parts sum exactly to the loan amount |
| Loans | Users who mark an EMI paid within 1 day of its due date after a reminder | Track from beta; set target from data |
| Detection | High-confidence precision per supported source | At least 98% on the maintained test corpus before auto-add may be offered |
| Duplicates | Duplicate ledger entries caused by ingestion | Under 0.1% in test corpus |
| Backup | Restore success for valid backups | 100% of release test cases |
| Offline | Core features working in airplane mode | 100% of acceptance tests |
| Performance | Cold start to interactive on defined mid-range device | Under 2 seconds with 100,000 transactions |
| Reliability | Crash-free sessions | At least 99.5% in beta, improving after |
| Usability | First-time group split without help | At least 80% completion |
| Usability | First-time loan setup without help | At least 80% completion |
| Portability | CSV/JSON export then re-import | No loss of supported fields |

Targets are goals, not claims about an existing build. Set the device baseline first and revise only with evidence.

## 5. Target users and jobs to be done

### 5.1 Personas

**A. Everyday tracker.** Wants to see where salary goes and keep records private.

**B. Flatmate or roommate.** Shares rent, utilities, groceries and internet.

**C. Traveller or event organiser.** Runs a trip group with uneven splits and a final settlement.

**D. Couple or family.** Shares household costs but keeps personal accounts separate.

**E. Privacy-conscious or low-connectivity user.** Wants no login, no mandatory cloud and no subscription trap.

**F. Automation-oriented Android user.** Wants bank and UPI alerts turned into reviewable entries.

**G. EMI borrower.** Holds a home, car, education or personal loan and wants to see what is left, what is due and how prepayment helps.

**H. Informal lender or borrower.** Lends to or borrows from family, friends or neighbours, often with interest quoted per month, and needs a polite, accurate record.

**I. Card user.** Tracks statement dates, minimum dues and card EMIs without paying late.

### 5.2 Jobs to be done

- "When I spend, help me record it in seconds."
- "When a bank alert arrives, tell me what you understood and ask before adding it."
- "When I pay for a group, work out who owes what."
- "When I get repaid, update the balance without recording income or a second purchase."
- "When an EMI is due, remind me and let me mark it paid in one tap."
- "When I lend money, remember who owes me and nudge them politely."
- "When I think about paying a loan early, show how much interest I save and when I become debt-free."
- "When I change phones, restore everything."
- "When I leave the app, let me take all my data."

## 6. Platform strategy and capture tiers

### 6.1 Capability decisions

| Capability | Android v1.0 | Notes |
| --- | --- | --- |
| Personal ledger, loans, groups offline | Yes | Core |
| Quick-add natural language | Yes | On-device, deterministic rules |
| Share-sheet capture | Yes | User shares a bank alert or text into the app |
| CSV/JSON/SMS-backup-file import | Yes | User selects the file |
| Local encrypted backup and restore | Yes | No account needed |
| Google Drive backup | Yes | Opt-in, least-privilege scope |
| Notification capture | v1.1 (P1) | Explicit Notification Access, supported apps only |
| SMS capture | Conditional (P1 gated) | Only if policy eligibility is confirmed |
| Multi-device sync, web, iOS | Not committed | Architecture ready (section 21) |

### 6.2 Three-tier capture strategy

The product must never depend on a single restricted permission.

- **Tier A, always available (P0):** manual entry, natural-language quick-add, share-sheet capture, file/CSV/statement import, recurring-item drafts, loan schedule drafts.
- **Tier B, user-enabled (P1):** payment-app and bank-app notification capture through Notification Access, limited to apps the user selects.
- **Tier C, policy-gated (P1, may never ship on Play):** SMS-based transaction capture.

### 6.3 Android SMS policy gate (re-verified 7 December 2026)

The sources reviewed are mixed. Google's permitted-use table lists "SMS-based money management" (for example, apps that track and manage budgets), subject to Play review and approval. Another current policy summary states that an app must be the designated default SMS, Phone or Assistant handler to request these permissions, with exceptions listed on a separate page. Several related policy changes take effect on 27 January 2027. Therefore:

- Treat SMS eligibility as **unconfirmed** until the Play Console declaration is reviewed and accepted.
- Do not ship a Play build requesting SMS permissions before approval.
- Declare only the minimum permission, after a prominent in-app disclosure; process on-device; never upload message bodies, OTPs or unrelated SMS.
- Stop SMS features at once if the permission is revoked or eligibility is lost.
- Re-check the live policy at design freeze, at beta, and before every release.
- A sideloaded or alternative-store build does not remove privacy or consent obligations.

### 6.4 Notification capture notes

Notification Access is a powerful user-granted capability. Use it only with a clear disclosure, limit it to selected apps, process locally, and make pause and revoke one tap away. Treat it as best-effort: apps change notification formats, and the system may not deliver every notification.

### 6.5 Background work reality

Scheduled backup, reminders and recurring drafts are best-effort. Android can defer periodic work for battery reasons. The UI must say "Last successful backup" and "Next eligible run", never promise an exact minute. Due-date reminders use a daily check at a user-chosen time plus in-app "Due soon" lists that do not rely on notifications.

## 7. Scope by release

### 7.1 v1.0 (P0): the MVP

Onboarding without an account; accounts and wallets; credit-card basics; income, expense, transfer, refund and adjustment; categories and emoji; tags; search and filters; quick-add bar; share-sheet capture; recurring items; group expenses on one device with all split types and settlement; **loans owed and lent, schedules, payments, prepayment, reminders, payoff view**; budgets (basic); insights (basic); net worth; app lock and privacy controls; CSV and JSON export and import with preview; encrypted local backup, Google Drive backup, verification and restore; English and Hindi; accessibility baseline; the design system.

### 7.2 v1.1 to v1.3 (P1)

Notification capture; SMS capture (if approved); parser packs; capture inbox with dedupe across sources; auto-add (opt-in) after accuracy gates; savings goals; advanced budgets; debt-to-income view; printable recovery key; home-screen widgets; rules manager.

### 7.3 v2.0 (P2)

Multi-currency conversion; subscription detection; avalanche/snowball debt strategies; manual assets for fuller net worth; PDF reports and loan statements; Splitwise import; on-device suggestions with local models.

### 7.4 Horizon (P3)

Optional end-to-end-encrypted sync; additional platforms through the shared domain layer; consent-based bank data connections where lawful and available; Wear OS glance; more Indian languages.

### 7.5 Explicitly removed from the committed scope

Web dashboard, iOS companion, first-party sync backend, group invitations over the network, automated email backup, a Go/Next.js service stack. These return only as P3 items after the Android app is stable.
