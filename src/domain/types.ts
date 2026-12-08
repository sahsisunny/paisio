export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP' | string;

export interface SyncMetadata {
  id: string;
  createdAt: string;
  updatedAt: string;
  deviceId: string;
  hlcTimestamp: string;
  isDeleted: boolean;
}

export type AccountType = 'bank' | 'cash' | 'upi_wallet' | 'credit_card' | 'savings';

export interface Account extends SyncMetadata {
  name: string;
  type: AccountType;
  /** Current balance in minor units (paise). For credit_card, negative means amount owed. */
  balanceMinor: number;
  creditLimitMinor?: number;
  billingDay?: number;
  dueDay?: number;
  minimumDueMinor?: number;
  statementBalanceMinor?: number;
  currency: CurrencyCode;
  emoji: string;
  color: string;
  isArchived: boolean;
}

export type TransactionType =
  | 'expense'
  | 'income'
  | 'transfer'
  | 'refund'
  | 'adjustment'
  | 'loan_disbursement'
  | 'emi_principal'
  | 'emi_interest'
  | 'settlement';

export type PaymentRail =
  | 'upi'
  | 'cash'
  | 'card'
  | 'netbanking'
  | 'neft_imps'
  | 'wallet'
  | 'other';

export type EntrySource =
  | 'manual'
  | 'quick_add'
  | 'share_sheet'
  | 'import'
  | 'recurring'
  | 'loan_schedule';

export interface Transaction extends SyncMetadata {
  type: TransactionType;
  amountMinor: number;
  currency: CurrencyCode;
  accountId: string;
  toAccountId?: string;
  categoryId?: string;
  merchant?: string;
  note?: string;
  tags: string[];
  dateISO: string;
  paymentRail: PaymentRail;
  groupId?: string;
  groupExpenseId?: string;
  loanId?: string;
  installmentId?: string;
  receiptUri?: string;
  dedupeFingerprint?: string;
  source: EntrySource;
}

export interface Category {
  id: string;
  name: string;
  nameHi: string;
  emoji: string;
  iconName?: string;
  color: string;
  kind: 'expense' | 'income' | 'both';
  isSystem: boolean;
}

export type GroupCategory = 'trip' | 'home' | 'couple' | 'event' | 'other';
export type SplitMethod = 'equal' | 'exact' | 'percentage' | 'shares';

export interface GroupMember {
  id: string;
  name: string;
  phoneOrNote?: string;
  isSelf: boolean;
}

export interface Group extends SyncMetadata {
  name: string;
  emoji: string;
  category: GroupCategory;
  defaultSplitMethod: SplitMethod;
  simplifyDebts?: boolean;
  members: GroupMember[];
}

export interface SplitShare {
  memberId: string;
  shareMinor: number;
  /** Raw input value: percentage (e.g. 50), shares (e.g. 2), or exact minor units */
  inputValue: number;
}

export interface GroupExpense extends SyncMetadata {
  groupId: string;
  title: string;
  totalMinor: number;
  currency: CurrencyCode;
  paidByMemberId: string;
  splitMethod: SplitMethod;
  shares: SplitShare[];
  dateISO: string;
  categoryId: string;
  note?: string;
  linkedTransactionId?: string;
}

export interface GroupSettlement extends SyncMetadata {
  groupId: string;
  fromMemberId: string;
  toMemberId: string;
  amountMinor: number;
  currency: CurrencyCode;
  dateISO: string;
  note?: string;
  linkedTransactionId?: string;
}

export type LoanDirection = 'borrowed' | 'lent';
export type LoanKind =
  | 'home'
  | 'car'
  | 'personal'
  | 'education'
  | 'gold'
  | 'bnpl'
  | 'card_emi'
  | 'informal';

export type InterestRateUnit = 'per_annum' | 'per_month';
export type InterestMethod = 'reducing' | 'flat' | 'zero';

export interface Loan extends SyncMetadata {
  name: string;
  direction: LoanDirection;
  kind: LoanKind;
  counterpartyName: string;
  principalMinor: number;
  /** Rate as entered by user, e.g. 8.5 (% p.a.) or 1.5 (% p.m.) */
  interestRatePct: number;
  rateUnit: InterestRateUnit;
  interestMethod: InterestMethod;
  tenureMonths: number;
  startDateISO: string;
  emiDayOfMonth: number;
  accountId?: string;
  reminderEnabled: boolean;
  notes?: string;
  status: 'active' | 'closed';
  currency: CurrencyCode;
}

export type InstallmentStatus = 'upcoming' | 'due' | 'paid' | 'overdue';

export interface LoanInstallment {
  id: string;
  loanId: string;
  installmentNumber: number;
  dueDateISO: string;
  principalMinor: number;
  interestMinor: number;
  totalMinor: number;
  remainingPrincipalAfterMinor: number;
  status: InstallmentStatus;
  paidDateISO?: string;
  paidAmountMinor?: number;
  linkedPrincipalTxId?: string;
  linkedInterestTxId?: string;
}

export interface Budget extends SyncMetadata {
  categoryId: string;
  limitMinor: number;
  period: 'monthly' | 'weekly';
  alertThresholdPct: number;
}

export type RecurrenceFrequency = 'daily' | 'weekly' | 'monthly' | 'yearly';

export interface RecurringItem extends SyncMetadata {
  title: string;
  type: 'expense' | 'income' | 'transfer';
  amountMinor: number;
  accountId: string;
  toAccountId?: string;
  categoryId: string;
  frequency: RecurrenceFrequency;
  nextDueDateISO: string;
  autoCreateDraft: boolean;
  isActive: boolean;
}

export interface CaptureProposal {
  id: string;
  rawText: string;
  source: 'share_sheet' | 'csv_import' | 'notification' | 'sms' | 'recurring';
  parsedType: TransactionType;
  parsedAmountMinor: number;
  parsedMerchant?: string;
  parsedRail: PaymentRail;
  parsedCategoryId?: string;
  parsedAccountId?: string;
  parsedDateISO: string;
  confidence: number;
  reason: string;
  dedupeFingerprint: string;
  duplicateOfTxId?: string;
  duplicateStatus: 'unique' | 'exact_duplicate' | 'ambiguous_match';
  status: 'pending' | 'accepted' | 'dismissed';
  createdAt: string;
}

// --- P1: Savings Goals, Rules Manager, Parser Packs ---

export interface SavingsGoal extends SyncMetadata {
  name: string;
  emoji: string;
  targetMinor: number;
  savedMinor: number;
  targetDateISO?: string;
  linkedAccountId?: string;
}

export interface CategorizationRule extends SyncMetadata {
  name: string;
  matchField: 'merchant' | 'note';
  matchPattern: string;
  assignCategoryId: string;
  assignTags: string[];
  isActive: boolean;
}

export interface ParserPack {
  id: string;
  name: string;
  provider: string;
  sourceKind: 'notification' | 'sms';
  patterns: string[];
  defaultRail: PaymentRail;
  enabled: boolean;
  accuracyOnCorpus: number;
}

// --- P2: Manual Assets, Subscriptions, Debt Strategies ---

export type AssetKind = 'real_estate' | 'gold' | 'mutual_funds' | 'stocks' | 'epf_ppf' | 'vehicle' | 'other';

export interface ManualAsset extends SyncMetadata {
  name: string;
  kind: AssetKind;
  valueMinor: number;
  currency: CurrencyCode;
  notes?: string;
}

export interface SubscriptionCandidate {
  merchant: string;
  amountMinor: number;
  cadenceDays: number;
  occurrences: number;
  estimatedAnnualMinor: number;
  lastDateISO: string;
}

export interface DebtStrategyResult {
  strategy: 'avalanche' | 'snowball';
  monthsToDebtFree: number;
  totalInterestMinor: number;
  payoffOrder: Array<{ loanId: string; loanName: string; payoffMonth: number }>;
}

export interface LocalSuggestion {
  id: string;
  kind: 'spike' | 'subscription' | 'savings' | 'debt';
  title: string;
  detail: string;
}

// --- P3: Sync Delta Bundle ---

export interface SyncDeltaBundle {
  format: 'paisio-sync-delta-v1';
  sourceDeviceId: string;
  exportedAt: string;
  sinceHlc: string;
  entities: {
    accounts: Account[];
    transactions: Transaction[];
    groups: Group[];
    groupExpenses: GroupExpense[];
    groupSettlements: GroupSettlement[];
    loans: Loan[];
    loanInstallments: LoanInstallment[];
    budgets: Budget[];
    recurringItems: RecurringItem[];
    goals: SavingsGoal[];
    assets: ManualAsset[];
    rules: CategorizationRule[];
  };
}


