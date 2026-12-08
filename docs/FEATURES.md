# Paisio — Features & Visual Guide

A detailed breakdown of Paisio's offline-first personal finance, group splitting, loan management, and analytics features across **iOS** and **Android**.

---

## 1. Home & Quick-Add (iOS & Android)

| iOS (Liquid Glass & Native Tabs) | Android (Material & Bottom Tabs) |
| :---: | :---: |
| ![Paisio iOS Home](screenshots/ios-latest.png) | ![Paisio Android Home](screenshots/android-latest.png) |

- **Live Net Worth Card:** Calculates Liquid Assets + Money Lent − Loans Owed − Credit Card Balances in real time, with a 1-tap **Hide / Mask** privacy toggle.
- **Natural-Language Quick-Add:** Type entries like `"chai 25 cash"`, `"uber 340 upi #travel"`, `"flight 4500 tomorrow"`, or `"dinner 1200 split with Rahul Priya"` and save instantly.
- **Due Soon & Recent Activity:** Surfaces upcoming EMIs/recurring bills and recent transactions with system 12-hour/24-hour timestamps.

---

## 2. Unified Personal Ledger

![Paisio Ledger Screen](screenshots/ledger-latest.png)

- **One Accounting Truth:** Supports `Expense`, `Income`, `Transfer`, `Refund`, `Adjustment`, `EMI Principal`, `EMI Interest`, and `Group Settlement` without double-counting principal repayments or settlements in spending/income totals.
- **Native Date & Time Pickers:** Cross-platform native iOS/Android date and time pickers (`@react-native-community/datetimepicker`) respecting your device's 12h/24h format, plus 1-tap quick chips (`Yesterday`, `Today`, `Tomorrow`, `+7 Days`, `Now`).
- **Search & Time Filters:** Filter by `All`, `Future`, `Past`, `Expense`, `Income`, `Transfer`, or search by merchant, note, or `#tag`.
- **Full Edit & Delete:** Tap any transaction to update or delete with automatic account balance reversal.
- **Auto-Categorization Rules:** Define merchant keyword rules to automatically assign categories and tags.

---

## 3. Splitwise-Style Group Expenses

![Paisio Groups Screen](screenshots/groups-latest.png)

- **Groups Overview & Month-Grouped Timeline:** Track overall balances, search/filter groups, collapse settled groups, and inspect month-grouped expense timelines.
- **All 4 Split Modes:**
  - **Equal (`=`)**
  - **Exact (`1.23`)**
  - **Percentage (`%`)**
  - **Shares (`‖`)**
  with exact minor-unit (paise) remainder distribution and live allocation validation.
- **Debt Simplification & Settlements:** Minimum-transfer debt simplification, partial or full **Settle Up** modal, and `"My Share"` vs `"Cash Paid"` analytics toggle.
- **Splitwise CSV Import:** Import existing Splitwise `.csv` exports directly into Paisio groups.

---

## 4. Loans, EMIs & Credit Cards

- **Borrowed & Money Lent:** Supports **Reducing Balance**, **Flat Rate**, and **Zero-Interest** schedules in both `% p.a.` and `% p.m.` (informal lending), with principal installments summing **exactly** to the loan principal.
- **Prepayment Simulator:** Preview interest saved, months saved, and the new debt-free date before recording a prepayment.
- **Debt-to-Income (DTI) & Payoff Strategies:** Live DTI ratio plus **Avalanche vs. Snowball** payoff comparison.
- **Polite Reminders & Credit Cards:** Share respectful payment reminders (English & Hindi) and track credit card limits, billing cycles, and utilization.

---

## 5. Full Analytics, Settings & Compliance

| Analytics & Charts | Settings, Vault & Legal |
| :---: | :---: |
| ![Paisio Insights & Analytics](screenshots/insights-latest.png) | ![Paisio Settings & Vault](screenshots/settings-latest.png) |

- **Full-Period Analytics:** Switch between **Daily**, **Weekly**, **Monthly**, and **All-Time** views with interactive category donut charts, income vs. expense bar charts, and tap-to-explain number drilldowns.
- **Multi-Currency Display:** View balances and summaries across `INR`, `USD`, `EUR`, `GBP`, `AED`, and `SGD`.
- **Backups & Portability:**
  - Passphrase-encrypted `.paisio` backups with recovery key
  - Open JSON export & restore
  - CSV export & CSV import with row preview
  - Printable HTML financial & loan statement export
- **Security, Languages & Legal:**
  - Native **Apple Face ID / Touch ID** & **Android Biometrics** + 4-digit PIN (`expo-secure-store`)
  - 6 languages: English, हिन्दी, मराठी, தமிழ், తెలుగు, বাংলা
  - Built-in **Privacy Policy**, **Terms & Conditions**, **Data Safety & Permissions**, and **Open Source & App Info** pages for Play Store & App Store compliance.
