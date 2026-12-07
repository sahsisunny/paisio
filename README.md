# Paisio — Expenses, Groups & Loan Manager

> **One private, local-first place to record your money, split costs with people, and stay on top of every loan, EMI, and amount owed.** Built with React Native (Expo SDK 58 + TypeScript) for **iOS** and **Android**.

---

## Sample Screenshots

| Home & Quick-Add (iOS Liquid Glass) | Groups & Loans Manager |
| :---: | :---: |
| ![Paisio Home Screen](docs/screenshots/paisio-home.svg) | ![Paisio Groups and Loans](docs/screenshots/paisio-groups-loans.svg) |

---

## Key Features

### 1. Unified Personal Ledger
- **One Accounting Truth:** Expense, Income, Transfer, Refund, Adjustment, EMI Principal, EMI Interest, and Group Settlement types. Principal repayments and group settlements **never** inflate spending or income.
- **Past & Future Entries:** Quick date chips (`Yesterday`, `Today`, `Tomorrow`, `+7 Days`, `+1 Month`) plus custom `YYYY-MM-DD` scheduling and `Future` / `Past` ledger filters.
- **Natural-Language Quick-Add:** On-device deterministic parser supporting entries like `"chai 25 cash"`, `"uber 340 upi #travel"`, `"flight 4500 tomorrow"`, and `"dinner 1200 split with Rahul Priya"`.
- **Full Edit & Delete:** Tap any entry to edit details or delete with automatic account balance reversal.
- **Auto-Categorization Rules:** Custom merchant keyword rules for automatic category & tag assignment.

### 2. Splitwise-Style Group Expenses
- **Groups Overview & Detail Timeline:** Overall balance summary, search & filter, collapsible settled-up groups, and month-grouped expense timelines.
- **All 4 Split Modes:** Equal (`=`), Exact (`1.23`), Percentage (`%`), and Shares (`‖`) with exact paise remainder distribution and live allocation validation (`₹X of ₹Y · ₹Z left`).
- **Debt Simplification & Settlements:** Minimum-transfer debt simplification, partial/full Settle Up modal, and `"My Share"` vs `"Cash Paid"` analytics toggle.
- **Splitwise CSV Import:** Import existing Splitwise CSV exports directly into Paisio groups.

### 3. Loans, EMIs & Credit Cards
- **Borrowed & Money Lent:** Reducing balance, flat rate, and zero-interest schedules supporting both `% p.a.` and `% p.m.` (informal lending). Principal installments sum **exactly** to the loan principal.
- **Prepayment Simulator:** Compare interest saved, months saved, and new debt-free date before recording a prepayment.
- **Debt-to-Income (DTI) & Strategies:** Live DTI ratio plus **Avalanche vs Snowball** payoff comparison.
- **Polite Reminders & Credit Cards:** Respectful, non-shaming reminder sharing (English & Hindi) and credit card limit/utilization tracking.

### 4. Insights, Goals & Local-First Backups
- **Cash Flow & Category Breakdown:** Tap any total to "Explain this number" with the exact contributing transactions and accounting rules.
- **Full Net Worth & Multi-Currency:** Includes liquid accounts, loans, credit cards, and manual assets (Mutual Funds, Gold, EPF/PPF, Real Estate) convertible across `INR`, `USD`, `EUR`, `GBP`, `AED`, and `SGD`.
- **Budgets, Savings Goals & Subscriptions:** Monthly category budgets, savings goal progress tracking, and local recurring subscription detection.
- **Portable Encrypted Backups:** Passphrase-encrypted `.paisio` backups (with printable recovery key), open JSON export/restore, CSV export/import with preview, HTML statement export, and HLC sync-delta bundles.
- **Security & Languages:** Native **Apple Face ID / Touch ID** & **Android Biometrics** (`expo-local-authentication`), balance masking, iOS native Liquid Glass (`expo-glass-effect` + `expo-blur`), and 6 languages (English, हिन्दी, मराठी, தமிழ், తెలుగు, বাংলা).

---

## Tech Stack

- **Framework:** React Native `0.88.1` · Expo SDK `~58.1.1` · TypeScript `~6.0.3`
- **Local Storage:** `expo-sqlite` (WAL mode + versioned migrations) & `expo-secure-store`
- **Native Capabilities:** `expo-local-authentication`, `expo-glass-effect`, `expo-blur`, `expo-file-system`, `expo-sharing`, `expo-document-picker`, `expo-notifications`
- **Testing:** Jest + `ts-jest`

---

## Getting Started

```bash
# 1. Install dependencies
npm install

# 2. Typecheck & run unit/integration tests
npx tsc --noEmit
npm test

# 3. Start Expo dev server
npx expo start

# 4. Run native iOS / Android builds (recommended for Liquid Glass & Biometrics)
npx expo run:ios
npx expo run:android
```

---

## Developer

**Sunny Sahsi**  
Website: [sunnysahsi.com](https://sunnysahsi.com) · GitHub: [@sahsisunny](https://github.com/sahsisunny)
