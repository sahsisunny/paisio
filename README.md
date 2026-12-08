# Paisio — Expenses, Groups & Loan Manager

> **One private, offline-first place to record your money, split costs with people, and stay on top of every loan, EMI, and amount owed.** Built with React Native (Expo SDK 58 + Expo Router + TypeScript) for **iOS** and **Android**.
>
> <a href="https://play.google.com/store/apps/details?id=com.sunnysahsi.paisio" target="_blank"><img alt="Get it on Google Play" src="https://play.google.com/intl/en_us/badges/static/images/badges/en_badge_web_generic.png" height="54" /></a>
>
> <a href="https://play.google.com/store/apps/details?id=com.sunnysahsi.paisio" target="_blank"><img alt="Get it on Google Play" src="https://play.google.com/intl/en_us/badges/static/images/badges/en_badge_web_generic.png" height="54" /></a>
>
> 📖 **[Read the full Features & Visual Guide →](docs/FEATURES.md)**

---

## Screenshots

| iOS (Liquid Glass & Native Tabs) | Android (Material & Bottom Tabs) |
| :---: | :---: |
| ![Paisio iOS Screen](docs/screenshots/ios-latest.png) | ![Paisio Android Screen](docs/screenshots/android-latest.png) |

---

## Key Features

### 1. Unified Personal Ledger
- **One Accounting Truth:** Expense, Income, Transfer, Refund, Adjustment, EMI Principal, EMI Interest, and Group Settlement types. Principal repayments and group settlements **never** inflate spending or income.
- **Native Date & Time Pickers:** Cross-platform native date & time selectors (`@react-native-community/datetimepicker`) respecting your device's 12h/24h clock format, plus quick chips (`Yesterday`, `Today`, `Tomorrow`, `+7 Days`, `Now`) and `Future` / `Past` ledger filters.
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

### 4. Full Analytics, Backups & Store Compliance
- **Daily, Weekly, Monthly & All-Time Analytics:** Interactive category breakdown donut charts, income vs. expense bar charts, net worth tracking (liquid accounts, loans, credit cards, manual assets), and tap-to-explain transaction drilldowns.
- **Multi-Currency Display:** Convert views across `INR`, `USD`, `EUR`, `GBP`, `AED`, and `SGD`.
- **Portable Encrypted Backups:** Passphrase-encrypted `.paisio` backups (with printable recovery key), JSON export/restore, CSV export/import with preview, and HTML statement export.
- **Security, Languages & Legal:** Native **Apple Face ID / Touch ID** & **Android Biometrics**, balance masking, iOS native Liquid Glass (`expo-glass-effect` + `expo-blur`), 24 Indian & global languages (`expo-localization` + `i18next` with automatic device detection), and built-in **Privacy Policy**, **Terms & Conditions**, **Data Safety & Permissions**, and **Open Source & App Info** pages.

---

## Tech Stack

- **Framework:** React Native `0.88.1` · Expo SDK `~58.1.1` · Expo Router `~58.0.34` · TypeScript `~6.0.3`
- **Local Storage:** `expo-sqlite` (WAL mode + versioned migrations) & `expo-secure-store`
- **Native Capabilities:** `expo-local-authentication`, `expo-glass-effect`, `expo-blur`, `expo-file-system`, `expo-sharing`, `expo-document-picker`, `expo-notifications`, `@react-native-community/datetimepicker`, `react-native-svg`
- **Testing:** Jest + `ts-jest`

---

## Getting Started

```bash
# 1. Install dependencies
npm install

# 2. Typecheck, lint & run unit/integration tests
npx tsc --noEmit
npm test

# 3. Start Expo dev server
npx expo start

# 4. Run native iOS / Android builds locally
npx expo run:ios
npx expo run:android
```

---

## Production Builds (EAS)

`eas.json` is configured for both sideloadable Android APKs and store releases:

```bash
# Direct installable Android APK (for testing / distribution)
npx eas-cli@latest build --platform android --profile preview

# Google Play Store (.aab)
npx eas-cli@latest build --platform android --profile production

# Apple App Store (.ipa)
npx eas-cli@latest build --platform ios --profile production
```

---

## Developer

**Sunny Sahsi**  
Website: [sunnysahsi.com](https://sunnysahsi.com) · GitHub: [@sahsisunny](https://github.com/sahsisunny) · Email: [sahsisunny@gmail.com](mailto:sahsisunny@gmail.com)  
Repository: [github.com/sahsisunny/paisio](https://github.com/sahsisunny/paisio)
