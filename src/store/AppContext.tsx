import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  BACKUP_SCHEMA_VERSION,
  PaisioBackupPayload,
  validateBackupPayload,
} from '../domain/backup';
import { computeDedupeFingerprint } from '../domain/dedupe';
import { advanceRecurrenceDate } from '../domain/insights';
import {
  DEFAULT_CATEGORIES,
  applyTransactionToAccounts,
  createSyncMetadata,
  generateId,
  touchSyncMetadata,
} from '../domain/ledger';
import { generateLoanSchedule } from '../domain/loans';
import { calculateSplitShares } from '../domain/splits';
import {
  applyCategorizationRules,
  createSyncDeltaBundle,
  mergeByHlc,
  parseSplitwiseCsv,
} from '../domain/p2Features';
import {
  Account,
  AccountType,
  Budget,
  CategorizationRule,
  Category,
  CurrencyCode,
  Group,
  GroupExpense,
  GroupSettlement,
  Loan,
  LoanInstallment,
  ManualAsset,
  PaymentRail,
  RecurringItem,
  SavingsGoal,
  SplitMethod,
  SyncDeltaBundle,
  Transaction,
  TransactionType,
} from '../domain/types';
import i18n, { Language, resolveLanguageCode } from '../i18n';
import {
  getSetting,
  loadAllCollections,
  replaceCollection,
  restoreCollectionsAtomic,
  setSetting,
  upsertEntity,
} from '../storage/database';
import { getOrCreateDedupeSecret, setDedupeSecret } from '../storage/secure';
import { refreshPaisioAndroidWidgets } from '../widgets/widgetTaskHandler';
import { syncDailyExpenseReminder } from '../utils/reminders';

export type AppLockTimeoutSeconds = 0 | 30 | 60 | 300;
export type AppLockMethod = 'biometric_or_passcode' | 'biometric_only';

export interface AppSettingsState {
  language: Language;
  themeMode: 'system' | 'light' | 'dark';
  hideBalances: boolean;
  appLockEnabled: boolean;
  appLockTimeoutSeconds: AppLockTimeoutSeconds;
  appLockMethod: AppLockMethod;
  appLockPrivacyOverlay: boolean;
  groupAnalyticsMode: 'my_share' | 'cash_paid';
  groupsEnabled: boolean;
  dailyReminderEnabled: boolean;
  dailyReminderTime: string;
  lastBackupAt: string | null;
  onboardingCompleted: boolean;
  displayCurrency: CurrencyCode;
  userName?: string;
}

export interface OnboardingAccountDraft {
  name: string;
  type: AccountType;
  openingBalanceMinor: number;
}

export interface OnboardingSetupInput {
  userName?: string;
  accountName?: string;
  accountType?: AccountType;
  openingBalanceMinor?: number;
  accounts?: OnboardingAccountDraft[];
  currency?: CurrencyCode;
}

interface AppContextValue {
  isLoading: boolean;
  dedupeSecret: string;
  settings: AppSettingsState;
  accounts: Account[];
  categories: Category[];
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

  completeOnboarding: (setup?: OnboardingSetupInput) => Promise<void>;
  updateSettings: (patch: Partial<AppSettingsState>) => Promise<void>;

  addAccount: (input: Omit<Account, keyof ReturnType<typeof createSyncMetadata>>) => Promise<Account>;
  updateAccount: (account: Account) => Promise<void>;
  deleteAccount: (accountId: string) => Promise<void>;

  addCategory: (input: {
    name: string;
    kind: Category['kind'];
    iconName?: string;
    emoji?: string;
    color?: string;
  }) => Promise<Category>;

  addTransaction: (input: {
    type: TransactionType;
    amountMinor: number;
    accountId: string;
    toAccountId?: string;
    categoryId?: string;
    merchant?: string;
    note?: string;
    tags?: string[];
    dateISO?: string;
    paymentRail?: PaymentRail;
    source?: Transaction['source'];
    groupId?: string;
    groupExpenseId?: string;
    loanId?: string;
    installmentId?: string;
  }) => Promise<Transaction>;
  updateTransaction: (tx: Transaction) => Promise<void>;
  deleteTransaction: (txId: string) => Promise<void>;

  addGroup: (input: {
    name: string;
    emoji: string;
    category: Group['category'];
    defaultSplitMethod: SplitMethod;
    memberNames: string[];
  }) => Promise<Group>;
  updateGroup: (group: Group) => Promise<void>;
  deleteGroup: (groupId: string) => Promise<void>;
  addGroupExpense: (input: {
    groupId: string;
    title: string;
    totalMinor: number;
    paidByMemberId: string;
    splitMethod: SplitMethod;
    participantInputs: Array<{ memberId: string; value?: number }>;
    categoryId: string;
    dateISO?: string;
    note?: string;
    recordInLedger?: boolean;
    accountId?: string;
  }) => Promise<GroupExpense>;
  updateGroupExpense: (expense: GroupExpense) => Promise<void>;
  deleteGroupExpense: (expenseId: string) => Promise<void>;
  settleGroupDebt: (input: {
    groupId: string;
    fromMemberId: string;
    toMemberId: string;
    amountMinor: number;
    accountId?: string;
    note?: string;
  }) => Promise<GroupSettlement>;

  addLoan: (
    input: Omit<Loan, keyof ReturnType<typeof createSyncMetadata> | 'status'>
  ) => Promise<Loan>;
  updateLoan: (loan: Loan) => Promise<void>;
  deleteLoan: (loanId: string) => Promise<void>;
  markInstallmentPaid: (installmentId: string, accountId: string) => Promise<void>;
  applyLoanPrepayment: (loanId: string, amountMinor: number, accountId: string) => Promise<void>;

  addBudget: (input: { categoryId: string; limitMinor: number; alertThresholdPct?: number }) => Promise<void>;
  deleteBudget: (budgetId: string) => Promise<void>;

  addRecurringItem: (
    input: Omit<RecurringItem, keyof ReturnType<typeof createSyncMetadata> | 'isActive'>
  ) => Promise<void>;
  postRecurringItem: (itemId: string) => Promise<void>;

  buildBackupPayload: (includeAttachments: boolean) => PaisioBackupPayload;
  restoreBackupPayload: (payload: PaisioBackupPayload) => Promise<void>;
  resetAppData: () => Promise<void>;
  importTransactionsBatch: (txs: Transaction[]) => Promise<number>;

  // P1-P3 actions
  addGoal: (input: {
    name: string;
    emoji: string;
    targetMinor: number;
    savedMinor?: number;
    targetDateISO?: string;
  }) => Promise<void>;
  contributeToGoal: (goalId: string, amountMinor: number) => Promise<void>;
  deleteGoal: (goalId: string) => Promise<void>;
  addAsset: (input: { name: string; kind: ManualAsset['kind']; valueMinor: number }) => Promise<void>;
  deleteAsset: (assetId: string) => Promise<void>;
  addRule: (input: { name: string; matchPattern: string; assignCategoryId: string; assignTags: string[] }) => Promise<void>;
  toggleRule: (ruleId: string) => Promise<void>;
  deleteRule: (ruleId: string) => Promise<void>;
  importSplitwiseGroup: (
    csvText: string,
    groupName: string,
    selfMemberId?: string
  ) => Promise<number>;
  exportSyncDelta: () => SyncDeltaBundle;
  mergeSyncDelta: (bundle: SyncDeltaBundle) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

const DEFAULT_SETTINGS: AppSettingsState = {
  language: 'system',
  themeMode: 'system',
  hideBalances: false,
  appLockEnabled: false,
  appLockTimeoutSeconds: 0,
  appLockMethod: 'biometric_or_passcode',
  appLockPrivacyOverlay: true,
  groupAnalyticsMode: 'my_share',
  groupsEnabled: false,
  dailyReminderEnabled: false,
  dailyReminderTime: '21:00',
  lastBackupAt: null,
  onboardingCompleted: false,
  displayCurrency: 'INR',
};

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isLoading, setIsLoading] = useState(true);
  const [dedupeSecret, setDedupeSecretState] = useState('init');
  const [settings, setSettings] = useState<AppSettingsState>(DEFAULT_SETTINGS);
  const settingsRef = useRef<AppSettingsState>(DEFAULT_SETTINGS);

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>(DEFAULT_CATEGORIES);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [groupExpenses, setGroupExpenses] = useState<GroupExpense[]>([]);
  const [groupSettlements, setGroupSettlements] = useState<GroupSettlement[]>([]);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [loanInstallments, setLoanInstallments] = useState<LoanInstallment[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [recurringItems, setRecurringItems] = useState<RecurringItem[]>([]);
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [assets, setAssets] = useState<ManualAsset[]>([]);
  const [rules, setRules] = useState<CategorizationRule[]>([]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [secret, dbData, rawSettings] = await Promise.all([
          getOrCreateDedupeSecret(),
          loadAllCollections(),
          getSetting('app_settings'),
        ]);
        if (!mounted) return;
        setDedupeSecretState(secret);
        if (rawSettings) {
          const merged = { ...DEFAULT_SETTINGS, ...JSON.parse(rawSettings) };
          settingsRef.current = merged;
          setSettings(merged);
          void i18n.changeLanguage(resolveLanguageCode(merged.language));
          void syncDailyExpenseReminder(
            merged.dailyReminderEnabled,
            merged.dailyReminderTime,
            merged.language
          );
        }
        setAccounts(dbData.accounts);
        setCategories(dbData.categories.length > 0 ? dbData.categories : DEFAULT_CATEGORIES);
        setTransactions(dbData.transactions);
        setGroups(dbData.groups);
        setGroupExpenses(dbData.groupExpenses);
        setGroupSettlements(dbData.groupSettlements);
        setLoans(dbData.loans);
        setLoanInstallments(dbData.loanInstallments);
        setBudgets(dbData.budgets);
        setRecurringItems(dbData.recurringItems);
        setGoals(dbData.goals);
        setAssets(dbData.assets);
        setRules(dbData.rules);
      } finally {
        if (mounted) setIsLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (isLoading) return;
    void refreshPaisioAndroidWidgets();
  }, [
    isLoading,
    accounts,
    transactions,
    groups,
    groupExpenses,
    groupSettlements,
    loans,
    settings.hideBalances,
    settings.displayCurrency,
  ]);

  const updateSettings = useCallback(async (patch: Partial<AppSettingsState>) => {
    const next = { ...settingsRef.current, ...patch };
    settingsRef.current = next;
    setSettings(next);
    if (patch.language) {
      void i18n.changeLanguage(resolveLanguageCode(patch.language));
    }
    if (
      patch.dailyReminderEnabled !== undefined ||
      patch.dailyReminderTime !== undefined ||
      patch.language !== undefined
    ) {
      void syncDailyExpenseReminder(
        next.dailyReminderEnabled,
        next.dailyReminderTime,
        next.language
      );
    }
    await setSetting('app_settings', JSON.stringify(next));
  }, []);

  const completeOnboarding = useCallback(
    async (setup?: OnboardingSetupInput) => {
      const currency: CurrencyCode = setup?.currency ?? 'INR';
      const drafts: OnboardingAccountDraft[] =
        setup?.accounts && setup.accounts.length > 0
          ? setup.accounts
          : [
              {
                name: setup?.accountName?.trim() || 'Bank Account',
                type: setup?.accountType ?? 'bank',
                openingBalanceMinor: setup?.openingBalanceMinor ?? 0,
              },
            ];

      const colorByType: Record<AccountType, string> = {
        bank: '#0F766E',
        cash: '#16A34A',
        upi_wallet: '#2563EB',
        credit_card: '#7C3AED',
        savings: '#0284C7',
      };
      const emojiByType: Record<AccountType, string> = {
        bank: '🏦',
        cash: '💵',
        upi_wallet: '📱',
        credit_card: '💳',
        savings: '💰',
      };

      const starterAccounts: Account[] = drafts.map((d) => ({
        ...createSyncMetadata('acc'),
        name: d.name.trim() || 'Account',
        type: d.type,
        balanceMinor: d.openingBalanceMinor,
        creditLimitMinor: d.type === 'credit_card' ? 10000000 : undefined,
        dueDay: d.type === 'credit_card' ? 5 : undefined,
        currency,
        emoji: emojiByType[d.type] ?? '🏦',
        color: colorByType[d.type] ?? '#0F766E',
        isArchived: false,
      }));

      if (!drafts.some((d) => d.type === 'cash')) {
        starterAccounts.push({
          ...createSyncMetadata('acc'),
          name: 'Cash Wallet',
          type: 'cash',
          balanceMinor: 0,
          currency,
          emoji: '💵',
          color: '#16A34A',
          isArchived: false,
        });
      }

      const nowISO = new Date().toISOString();
      const openingTxs: Transaction[] = starterAccounts
        .filter((acc) => acc.balanceMinor !== 0)
        .map((acc) => ({
          ...createSyncMetadata('tx'),
          type: 'adjustment',
          amountMinor: Math.abs(acc.balanceMinor),
          currency: acc.currency,
          accountId: acc.id,
          merchant: 'Opening Balance',
          note: 'Initial balance from onboarding',
          tags: ['opening'],
          dateISO: nowISO,
          paymentRail: 'other',
          source: 'manual',
          isRecurring: false,
        }));

      await replaceCollection('accounts', starterAccounts);
      await replaceCollection('categories', DEFAULT_CATEGORIES);
      if (openingTxs.length > 0) {
        await replaceCollection('transactions', openingTxs);
        setTransactions(openingTxs);
      }
      setAccounts(starterAccounts);
      setCategories(DEFAULT_CATEGORIES);

      await updateSettings({
        onboardingCompleted: true,
        displayCurrency: currency,
        ...(setup?.userName?.trim() ? { userName: setup.userName.trim() } : {}),
      });
    },
    [updateSettings]
  );

  const addAccount = useCallback(
    async (input: Omit<Account, keyof ReturnType<typeof createSyncMetadata>>) => {
      const acc: Account = {
        ...createSyncMetadata('acc'),
        ...input,
      };
      await upsertEntity('accounts', acc);
      setAccounts((prev) => [acc, ...prev]);
      return acc;
    },
    []
  );

  const updateAccount = useCallback(async (account: Account) => {
    const updated = touchSyncMetadata(account);
    await upsertEntity('accounts', updated);
    setAccounts((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
  }, []);

  const deleteAccount = useCallback(async (accountId: string) => {
    setAccounts((prev) => {
      const target = prev.find((a) => a.id === accountId);
      if (!target) return prev;
      const archived = touchSyncMetadata({ ...target, isArchived: true, isDeleted: true });
      void upsertEntity('accounts', archived);
      return prev.map((a) => (a.id === accountId ? archived : a));
    });
  }, []);

  const addCategory = useCallback(
    async (input: { name: string; kind: Category['kind']; iconName?: string; emoji?: string; color?: string }) => {
      const cat: Category = {
        id: generateId('cat'),
        name: input.name.trim(),
        nameHi: input.name.trim(),
        emoji: input.emoji?.trim() || '🏷️',
        iconName: input.emoji?.trim() ? undefined : input.iconName ?? 'pricetag',
        color: input.color ?? '#0F766E',
        kind: input.kind,
        isSystem: false,
      };
      const next = [...categories, cat];
      await replaceCollection('categories', next);
      setCategories(next);
      return cat;
    },
    [categories]
  );

  const addTransaction = useCallback(
    async (input: {
      type: TransactionType;
      amountMinor: number;
      accountId: string;
      toAccountId?: string;
      categoryId?: string;
      merchant?: string;
      note?: string;
      tags?: string[];
      dateISO?: string;
      paymentRail?: PaymentRail;
      source?: Transaction['source'];
      groupId?: string;
      groupExpenseId?: string;
      loanId?: string;
      installmentId?: string;
    }) => {
      const dateISO = input.dateISO ?? new Date().toISOString().slice(0, 10);
      const paymentRail = input.paymentRail ?? 'upi';
      const ruled = applyCategorizationRules(
        { merchant: input.merchant, note: input.note, categoryId: input.categoryId, tags: input.tags },
        rules
      );
      const fp = computeDedupeFingerprint(dedupeSecret, {
        amountMinor: input.amountMinor,
        dateISO,
        type: input.type,
        rail: paymentRail,
        merchant: input.merchant,
      });

      const tx: Transaction = {
        ...createSyncMetadata('tx'),
        type: input.type,
        amountMinor: input.amountMinor,
        currency: 'INR',
        accountId: input.accountId,
        toAccountId: input.toAccountId,
        categoryId: ruled.categoryId,
        merchant: input.merchant,
        note: input.note,
        tags: ruled.tags,
        dateISO,
        paymentRail,
        source: input.source ?? 'manual',
        groupId: input.groupId,
        groupExpenseId: input.groupExpenseId,
        loanId: input.loanId,
        installmentId: input.installmentId,
        dedupeFingerprint: fp,
      };

      await upsertEntity('transactions', tx);
      setTransactions((prev) => [tx, ...prev]);

      setAccounts((prev) => {
        const next = applyTransactionToAccounts(prev, tx, false);
        void replaceCollection('accounts', next);
        return next;
      });

      return tx;
    },
    [dedupeSecret, rules]
  );

  const updateTransaction = useCallback(
    async (updatedTx: Transaction) => {
      const existing = transactions.find((t) => t.id === updatedTx.id);
      if (!existing) return;

      const fp = computeDedupeFingerprint(dedupeSecret, {
        amountMinor: updatedTx.amountMinor,
        dateISO: updatedTx.dateISO,
        type: updatedTx.type,
        rail: updatedTx.paymentRail,
        merchant: updatedTx.merchant,
      });

      const touched = touchSyncMetadata({ ...updatedTx, dedupeFingerprint: fp });
      await upsertEntity('transactions', touched);
      setTransactions((prev) => prev.map((t) => (t.id === touched.id ? touched : t)));

      setAccounts((prev) => {
        const reversed = applyTransactionToAccounts(prev, existing, true);
        const applied = applyTransactionToAccounts(reversed, touched, false);
        void replaceCollection('accounts', applied);
        return applied;
      });
    },
    [dedupeSecret, transactions]
  );

  const deleteTransaction = useCallback(async (txId: string) => {
    setTransactions((prev) => {
      const target = prev.find((t) => t.id === txId);
      if (!target) return prev;
      const softDeleted = touchSyncMetadata({ ...target, isDeleted: true });
      void upsertEntity('transactions', softDeleted);
      setAccounts((accPrev) => {
        const reversed = applyTransactionToAccounts(accPrev, target, true);
        void replaceCollection('accounts', reversed);
        return reversed;
      });
      return prev.map((t) => (t.id === txId ? softDeleted : t));
    });
  }, []);

  const addGroup = useCallback(
    async (input: {
      name: string;
      emoji: string;
      category: Group['category'];
      defaultSplitMethod: SplitMethod;
      memberNames: string[];
    }) => {
      const members = [
        { id: generateId('mem'), name: 'You', isSelf: true },
        ...input.memberNames
          .map((n) => n.trim())
          .filter(Boolean)
          .map((name) => ({ id: generateId('mem'), name, isSelf: false })),
      ];
      const group: Group = {
        ...createSyncMetadata('grp'),
        name: input.name,
        emoji: input.emoji,
        category: input.category,
        defaultSplitMethod: input.defaultSplitMethod,
        members,
      };
      await upsertEntity('groups', group);
      setGroups((prev) => [group, ...prev]);
      return group;
    },
    []
  );

  const addGroupExpense = useCallback(
    async (input: {
      groupId: string;
      title: string;
      totalMinor: number;
      paidByMemberId: string;
      splitMethod: SplitMethod;
      participantInputs: Array<{ memberId: string; value?: number }>;
      categoryId: string;
      dateISO?: string;
      note?: string;
      recordInLedger?: boolean;
      accountId?: string;
    }) => {
      const shares = calculateSplitShares(
        input.totalMinor,
        input.splitMethod,
        input.participantInputs
      );
      const dateISO = input.dateISO ?? new Date().toISOString().slice(0, 10);
      const expenseId = generateId('gexp');
      let linkedTransactionId: string | undefined;

      if (input.recordInLedger && input.accountId) {
        const tx = await addTransaction({
          type: 'expense',
          amountMinor: input.totalMinor,
          accountId: input.accountId,
          categoryId: input.categoryId,
          merchant: input.title,
          note: input.note ?? 'Group expense',
          dateISO,
          paymentRail: 'upi',
          source: 'manual',
          groupId: input.groupId,
          groupExpenseId: expenseId,
        });
        linkedTransactionId = tx.id;
      }

      const gexp: GroupExpense = {
        ...createSyncMetadata('gexp'),
        id: expenseId,
        groupId: input.groupId,
        title: input.title,
        totalMinor: input.totalMinor,
        currency: 'INR',
        paidByMemberId: input.paidByMemberId,
        splitMethod: input.splitMethod,
        shares,
        dateISO,
        categoryId: input.categoryId,
        note: input.note,
        linkedTransactionId,
      };
      await upsertEntity('groupExpenses', gexp);
      setGroupExpenses((prev) => [gexp, ...prev]);
      return gexp;
    },
    [addTransaction]
  );

  const settleGroupDebt = useCallback(
    async (input: {
      groupId: string;
      fromMemberId: string;
      toMemberId: string;
      amountMinor: number;
      accountId?: string;
      note?: string;
    }) => {
      const dateISO = new Date().toISOString().slice(0, 10);
      let linkedTransactionId: string | undefined;

      if (input.accountId) {
        const tx = await addTransaction({
          type: 'settlement',
          amountMinor: input.amountMinor,
          accountId: input.accountId,
          categoryId: 'cat_other',
          merchant: 'Group Settlement',
          note: input.note ?? 'Settled group balance',
          dateISO,
          paymentRail: 'upi',
          source: 'manual',
          groupId: input.groupId,
        });
        linkedTransactionId = tx.id;
      }

      const st: GroupSettlement = {
        ...createSyncMetadata('gstl'),
        groupId: input.groupId,
        fromMemberId: input.fromMemberId,
        toMemberId: input.toMemberId,
        amountMinor: input.amountMinor,
        currency: 'INR',
        dateISO,
        note: input.note,
        linkedTransactionId,
      };

      await upsertEntity('groupSettlements', st);
      setGroupSettlements((prev) => [st, ...prev]);
      return st;
    },
    [addTransaction]
  );

  const addLoan = useCallback(
    async (input: Omit<Loan, keyof ReturnType<typeof createSyncMetadata> | 'status'>) => {
      const loan: Loan = {
        ...createSyncMetadata('loan'),
        ...input,
        status: 'active',
      };
      const schedule = generateLoanSchedule(loan);
      await upsertEntity('loans', loan);
      for (const inst of schedule) {
        await upsertEntity('loanInstallments', inst);
      }
      setLoans((prev) => [loan, ...prev]);
      setLoanInstallments((prev) => [...prev, ...schedule]);
      return loan;
    },
    []
  );

  const markInstallmentPaid = useCallback(
    async (installmentId: string, accountId: string) => {
      const inst = loanInstallments.find((i) => i.id === installmentId);
      if (!inst || inst.status === 'paid') return;
      const loan = loans.find((l) => l.id === inst.loanId);
      const today = new Date().toISOString().slice(0, 10);

      let linkedPrincipalTxId: string | undefined;
      let linkedInterestTxId: string | undefined;

      if (loan?.direction === 'borrowed') {
        if (inst.principalMinor > 0) {
          const pTx = await addTransaction({
            type: 'emi_principal',
            amountMinor: inst.principalMinor,
            accountId,
            categoryId: 'cat_loan',
            merchant: loan.name,
            note: `EMI #${inst.installmentNumber} Principal`,
            dateISO: today,
            paymentRail: 'netbanking',
            source: 'loan_schedule',
            loanId: loan.id,
            installmentId: inst.id,
          });
          linkedPrincipalTxId = pTx.id;
        }
        if (inst.interestMinor > 0) {
          const iTx = await addTransaction({
            type: 'emi_interest',
            amountMinor: inst.interestMinor,
            accountId,
            categoryId: 'cat_loan',
            merchant: loan.name,
            note: `EMI #${inst.installmentNumber} Interest`,
            dateISO: today,
            paymentRail: 'netbanking',
            source: 'loan_schedule',
            loanId: loan.id,
            installmentId: inst.id,
          });
          linkedInterestTxId = iTx.id;
        }
      } else if (loan?.direction === 'lent') {
        // Money lent returned -> settlement (not spending/income)
        const rTx = await addTransaction({
          type: 'settlement',
          amountMinor: inst.totalMinor,
          accountId,
          toAccountId: accountId,
          categoryId: 'cat_loan',
          merchant: loan.counterpartyName,
          note: `Repayment #${inst.installmentNumber} from ${loan.counterpartyName}`,
          dateISO: today,
          paymentRail: 'upi',
          source: 'loan_schedule',
          loanId: loan.id,
          installmentId: inst.id,
        });
        linkedPrincipalTxId = rTx.id;
      }

      const updatedInst: LoanInstallment = {
        ...inst,
        status: 'paid',
        paidDateISO: today,
        paidAmountMinor: inst.totalMinor,
        linkedPrincipalTxId,
        linkedInterestTxId,
      };
      await upsertEntity('loanInstallments', updatedInst);

      const nextInsts = loanInstallments.map((i) => (i.id === installmentId ? updatedInst : i));
      setLoanInstallments(nextInsts);

      // Close loan if all installments are paid
      if (loan && nextInsts.filter((i) => i.loanId === loan.id).every((i) => i.status === 'paid')) {
        const closedLoan = touchSyncMetadata({ ...loan, status: 'closed' as const });
        await upsertEntity('loans', closedLoan);
        setLoans((prev) => prev.map((l) => (l.id === loan.id ? closedLoan : l)));
      }
    },
    [addTransaction, loanInstallments, loans]
  );

  const applyLoanPrepayment = useCallback(
    async (loanId: string, amountMinor: number, accountId: string) => {
      const loan = loans.find((l) => l.id === loanId);
      if (!loan || amountMinor <= 0) return;

      const today = new Date().toISOString().slice(0, 10);
      await addTransaction({
        type: 'emi_principal',
        amountMinor,
        accountId,
        categoryId: 'cat_loan',
        merchant: loan.name,
        note: 'Loan Prepayment (Principal)',
        dateISO: today,
        paymentRail: 'netbanking',
        source: 'loan_schedule',
        loanId: loan.id,
      });

      const paidInsts = loanInstallments.filter((i) => i.loanId === loanId && i.status === 'paid');
      const unpaidInsts = loanInstallments.filter((i) => i.loanId === loanId && i.status !== 'paid');
      const remainingPrincipal = unpaidInsts.reduce((s, i) => s + i.principalMinor, 0);
      const newRemaining = Math.max(0, remainingPrincipal - amountMinor);

      if (newRemaining === 0) {
        const closedInsts = unpaidInsts.map((i) => ({
          ...i,
          principalMinor: 0,
          interestMinor: 0,
          totalMinor: 0,
          remainingPrincipalAfterMinor: 0,
          status: 'paid' as const,
          paidDateISO: today,
        }));
        const allUpdated = loanInstallments.map(
          (i) => closedInsts.find((c) => c.id === i.id) ?? i
        );
        await replaceCollection('loanInstallments', allUpdated);
        setLoanInstallments(allUpdated);

        const closedLoan = touchSyncMetadata({ ...loan, status: 'closed' as const });
        await upsertEntity('loans', closedLoan);
        setLoans((prev) => prev.map((l) => (l.id === loanId ? closedLoan : l)));
      } else {
        const regenerated = generateLoanSchedule({
          ...loan,
          principalMinor: newRemaining,
          tenureMonths: unpaidInsts.length,
          startDateISO: unpaidInsts[0]?.dueDateISO ?? today,
        }).map((inst, idx) => ({
          ...inst,
          installmentNumber: paidInsts.length + idx + 1,
        }));

        const otherInsts = loanInstallments.filter((i) => i.loanId !== loanId || i.status === 'paid');
        const nextAll = [...otherInsts, ...regenerated];
        await replaceCollection('loanInstallments', nextAll);
        setLoanInstallments(nextAll);
      }
    },
    [addTransaction, loanInstallments, loans]
  );

  const addBudget = useCallback(
    async (input: { categoryId: string; limitMinor: number; alertThresholdPct?: number }) => {
      const budget: Budget = {
        ...createSyncMetadata('bud'),
        categoryId: input.categoryId,
        limitMinor: input.limitMinor,
        period: 'monthly',
        alertThresholdPct: input.alertThresholdPct ?? 80,
      };
      await upsertEntity('budgets', budget);
      setBudgets((prev) => [budget, ...prev]);
    },
    []
  );

  const deleteBudget = useCallback(async (budgetId: string) => {
    setBudgets((prev) => {
      const target = prev.find((b) => b.id === budgetId);
      if (!target) return prev;
      const deleted = touchSyncMetadata({ ...target, isDeleted: true });
      void upsertEntity('budgets', deleted);
      return prev.map((b) => (b.id === budgetId ? deleted : b));
    });
  }, []);

  const addRecurringItem = useCallback(
    async (input: Omit<RecurringItem, keyof ReturnType<typeof createSyncMetadata> | 'isActive'>) => {
      const item: RecurringItem = {
        ...createSyncMetadata('rec'),
        ...input,
        isActive: true,
      };
      await upsertEntity('recurringItems', item);
      setRecurringItems((prev) => [item, ...prev]);
    },
    []
  );

  const postRecurringItem = useCallback(
    async (itemId: string) => {
      const item = recurringItems.find((r) => r.id === itemId);
      if (!item) return;

      await addTransaction({
        type: item.type,
        amountMinor: item.amountMinor,
        accountId: item.accountId,
        toAccountId: item.toAccountId,
        categoryId: item.categoryId,
        merchant: item.title,
        note: `Recurring (${item.frequency})`,
        dateISO: item.nextDueDateISO,
        paymentRail: 'netbanking',
        source: 'recurring',
      });

      const updated = touchSyncMetadata({
        ...item,
        nextDueDateISO: advanceRecurrenceDate(item.nextDueDateISO, item.frequency),
      });
      await upsertEntity('recurringItems', updated);
      setRecurringItems((prev) => prev.map((r) => (r.id === itemId ? updated : r)));
    },
    [addTransaction, recurringItems]
  );

  const buildBackupPayload = useCallback(
    (includeAttachments: boolean): PaisioBackupPayload => ({
      schemaVersion: BACKUP_SCHEMA_VERSION,
      app: 'paisio',
      exportedAt: new Date().toISOString(),
      dedupeSecret,
      includeAttachments,
      settings: {
        language: settings.language,
        themeMode: settings.themeMode,
        hideBalances: settings.hideBalances,
        groupAnalyticsMode: settings.groupAnalyticsMode,
        displayCurrency: settings.displayCurrency,
        userName: settings.userName,
      },
      data: {
        accounts,
        categories,
        transactions: includeAttachments
          ? transactions
          : transactions.map((t) => ({ ...t, receiptUri: undefined })),
        groups,
        groupExpenses,
        groupSettlements,
        loans,
        loanInstallments,
        budgets,
        recurringItems,
        goals,
        assets,
        rules,
      },
    }),
    [
      accounts,
      assets,
      budgets,
      categories,
      dedupeSecret,
      goals,
      groupExpenses,
      groupSettlements,
      groups,
      loanInstallments,
      loans,
      recurringItems,
      rules,
      settings.displayCurrency,
      settings.groupAnalyticsMode,
      settings.hideBalances,
      settings.language,
      settings.themeMode,
      settings.userName,
      transactions,
    ]
  );

  const restoreBackupPayload = useCallback(async (rawPayload: PaisioBackupPayload) => {
    const payload = validateBackupPayload(rawPayload);
    const d = payload.data;
    const nextCategories = d.categories?.length ? d.categories : DEFAULT_CATEGORIES;

    await restoreCollectionsAtomic({
      accounts: d.accounts ?? [],
      categories: nextCategories,
      transactions: d.transactions ?? [],
      groups: d.groups ?? [],
      groupExpenses: d.groupExpenses ?? [],
      groupSettlements: d.groupSettlements ?? [],
      loans: d.loans ?? [],
      loanInstallments: d.loanInstallments ?? [],
      budgets: d.budgets ?? [],
      recurringItems: d.recurringItems ?? [],
      ...(Array.isArray(d.goals) ? { goals: d.goals } : {}),
      ...(Array.isArray(d.assets) ? { assets: d.assets } : {}),
      ...(Array.isArray(d.rules) ? { rules: d.rules } : {}),
    });

    if (typeof payload.dedupeSecret === 'string' && payload.dedupeSecret.length > 0) {
      await setDedupeSecret(payload.dedupeSecret);
      setDedupeSecretState(payload.dedupeSecret);
    }

    setAccounts(d.accounts ?? []);
    setCategories(nextCategories);
    setTransactions(d.transactions ?? []);
    setGroups(d.groups ?? []);
    setGroupExpenses(d.groupExpenses ?? []);
    setGroupSettlements(d.groupSettlements ?? []);
    setLoans(d.loans ?? []);
    setLoanInstallments(d.loanInstallments ?? []);
    setBudgets(d.budgets ?? []);
    setRecurringItems(d.recurringItems ?? []);
    if (Array.isArray(d.goals)) setGoals(d.goals);
    if (Array.isArray(d.assets)) setAssets(d.assets);
    if (Array.isArray(d.rules)) setRules(d.rules);

    const restoredSettingsPatch: Partial<AppSettingsState> = {
      onboardingCompleted: true,
    };
    if (payload.settings) {
      if (payload.settings.language) restoredSettingsPatch.language = payload.settings.language as Language;
      if (payload.settings.themeMode) restoredSettingsPatch.themeMode = payload.settings.themeMode;
      if (typeof payload.settings.hideBalances === 'boolean') {
        restoredSettingsPatch.hideBalances = payload.settings.hideBalances;
      }
      if (payload.settings.groupAnalyticsMode) {
        restoredSettingsPatch.groupAnalyticsMode = payload.settings.groupAnalyticsMode;
      }
      if (payload.settings.displayCurrency) {
        restoredSettingsPatch.displayCurrency = payload.settings.displayCurrency;
      }
      if (typeof payload.settings.userName === 'string') {
        restoredSettingsPatch.userName = payload.settings.userName;
      }
    }
    await updateSettings(restoredSettingsPatch);
  }, [updateSettings]);

  const resetAppData = useCallback(async () => {
    await replaceCollection('accounts', []);
    await replaceCollection('categories', DEFAULT_CATEGORIES);
    await replaceCollection('transactions', []);
    await replaceCollection('groups', []);
    await replaceCollection('groupExpenses', []);
    await replaceCollection('groupSettlements', []);
    await replaceCollection('loans', []);
    await replaceCollection('loanInstallments', []);
    await replaceCollection('budgets', []);
    await replaceCollection('recurringItems', []);
    await replaceCollection('goals', []);
    await replaceCollection('assets', []);
    await replaceCollection('rules', []);
    await setSetting('app_settings', JSON.stringify(DEFAULT_SETTINGS));

    setAccounts([]);
    setCategories(DEFAULT_CATEGORIES);
    setTransactions([]);
    setGroups([]);
    setGroupExpenses([]);
    setGroupSettlements([]);
    setLoans([]);
    setLoanInstallments([]);
    setBudgets([]);
    setRecurringItems([]);
    setGoals([]);
    setAssets([]);
    setRules([]);
    setSettings(DEFAULT_SETTINGS);
  }, []);

  const importTransactionsBatch = useCallback(
    async (txs: Transaction[]) => {
      let added = 0;
      for (const tx of txs) {
        await addTransaction({
          type: tx.type,
          amountMinor: tx.amountMinor,
          accountId: tx.accountId,
          toAccountId: tx.toAccountId,
          categoryId: tx.categoryId,
          merchant: tx.merchant,
          note: tx.note,
          tags: tx.tags,
          dateISO: tx.dateISO,
          paymentRail: tx.paymentRail,
          source: 'import',
        });
        added++;
      }
      return added;
    },
    [addTransaction]
  );

  // --- P1-P3 Callbacks ---

  const addGoal = useCallback(
    async (input: {
      name: string;
      emoji: string;
      targetMinor: number;
      savedMinor?: number;
      targetDateISO?: string;
    }) => {
      const goal: SavingsGoal = {
        ...createSyncMetadata('goal'),
        name: input.name,
        emoji: input.emoji,
        targetMinor: input.targetMinor,
        savedMinor: Math.max(0, input.savedMinor ?? 0),
        targetDateISO: input.targetDateISO,
      };
      await upsertEntity('goals', goal);
      setGoals((prev) => [goal, ...prev]);
    },
    []
  );

  const contributeToGoal = useCallback(
    async (goalId: string, amountMinor: number) => {
      const target = goals.find((g) => g.id === goalId);
      if (!target || amountMinor === 0) return;
      const nextSaved = Math.max(0, target.savedMinor + amountMinor);
      const updated = touchSyncMetadata({ ...target, savedMinor: nextSaved });
      await upsertEntity('goals', updated);
      setGoals((prev) => prev.map((g) => (g.id === goalId ? updated : g)));
    },
    [goals]
  );

  const addAsset = useCallback(
    async (input: { name: string; kind: ManualAsset['kind']; valueMinor: number }) => {
      const asset: ManualAsset = {
        ...createSyncMetadata('ast'),
        name: input.name,
        kind: input.kind,
        valueMinor: input.valueMinor,
        currency: 'INR',
      };
      await upsertEntity('assets', asset);
      setAssets((prev) => [asset, ...prev]);
    },
    []
  );

  const addRule = useCallback(
    async (input: {
      name: string;
      matchPattern: string;
      assignCategoryId: string;
      assignTags: string[];
    }) => {
      const rule: CategorizationRule = {
        ...createSyncMetadata('rule'),
        name: input.name,
        matchField: 'merchant',
        matchPattern: input.matchPattern,
        assignCategoryId: input.assignCategoryId,
        assignTags: input.assignTags,
        isActive: true,
      };
      await upsertEntity('rules', rule);
      setRules((prev) => [rule, ...prev]);
    },
    []
  );

  const toggleRule = useCallback(
    async (ruleId: string) => {
      const target = rules.find((r) => r.id === ruleId);
      if (!target) return;
      const updated = touchSyncMetadata({ ...target, isActive: !target.isActive });
      await upsertEntity('rules', updated);
      setRules((prev) => prev.map((r) => (r.id === ruleId ? updated : r)));
    },
    [rules]
  );

  const importSplitwiseGroup = useCallback(
    async (csvText: string, groupName: string, selfMemberId?: string) => {
      const { group, expenses, settlements } = parseSplitwiseCsv(csvText, groupName);
      const finalGroup: Group = selfMemberId
        ? {
            ...group,
            members: group.members.map((m) => ({
              ...m,
              isSelf: m.id === selfMemberId,
            })),
          }
        : group;
      await upsertEntity('groups', finalGroup);
      for (const exp of expenses) {
        await upsertEntity('groupExpenses', exp);
      }
      for (const stl of settlements) {
        await upsertEntity('groupSettlements', stl);
      }
      setGroups((prev) => [finalGroup, ...prev]);
      setGroupExpenses((prev) => [...expenses, ...prev]);
      if (settlements.length > 0) {
        setGroupSettlements((prev) => [...settlements, ...prev]);
      }
      return expenses.length + settlements.length;
    },
    []
  );

  const exportSyncDelta = useCallback(
    (): SyncDeltaBundle =>
      createSyncDeltaBundle('local-device', '0', {
        accounts,
        transactions,
        groups,
        groupExpenses,
        groupSettlements,
        loans,
        loanInstallments,
        budgets,
        recurringItems,
        goals,
        assets,
        rules,
      }),
    [
      accounts,
      assets,
      budgets,
      goals,
      groupExpenses,
      groupSettlements,
      groups,
      loanInstallments,
      loans,
      recurringItems,
      rules,
      transactions,
    ]
  );

  const mergeSyncDelta = useCallback(async (bundle: SyncDeltaBundle) => {
    const e = bundle.entities;
    const mergedAccs = mergeByHlc(accounts, e.accounts ?? []);
    const mergedTxs = mergeByHlc(transactions, e.transactions ?? []);
    const mergedGroups = mergeByHlc(groups, e.groups ?? []);
    const mergedGExp = mergeByHlc(groupExpenses, e.groupExpenses ?? []);
    const mergedGStl = mergeByHlc(groupSettlements, e.groupSettlements ?? []);
    const mergedLoans = mergeByHlc(loans, e.loans ?? []);
    const mergedBuds = mergeByHlc(budgets, e.budgets ?? []);
    const mergedRecs = mergeByHlc(recurringItems, e.recurringItems ?? []);
    const mergedGoals = mergeByHlc(goals, e.goals ?? []);
    const mergedAssets = mergeByHlc(assets, e.assets ?? []);
    const mergedRules = mergeByHlc(rules, e.rules ?? []);

    await Promise.all([
      replaceCollection('accounts', mergedAccs),
      replaceCollection('transactions', mergedTxs),
      replaceCollection('groups', mergedGroups),
      replaceCollection('groupExpenses', mergedGExp),
      replaceCollection('groupSettlements', mergedGStl),
      replaceCollection('loans', mergedLoans),
      replaceCollection('budgets', mergedBuds),
      replaceCollection('recurringItems', mergedRecs),
      replaceCollection('goals', mergedGoals),
      replaceCollection('assets', mergedAssets),
      replaceCollection('rules', mergedRules),
    ]);

    setAccounts(mergedAccs);
    setTransactions(mergedTxs);
    setGroups(mergedGroups);
    setGroupExpenses(mergedGExp);
    setGroupSettlements(mergedGStl);
    setLoans(mergedLoans);
    setBudgets(mergedBuds);
    setRecurringItems(mergedRecs);
    setGoals(mergedGoals);
    setAssets(mergedAssets);
    setRules(mergedRules);
  }, [accounts, assets, budgets, goals, groupExpenses, groupSettlements, groups, loans, recurringItems, rules, transactions]);

  const updateGroup = useCallback(async (group: Group) => {
    const touched = touchSyncMetadata(group);
    await upsertEntity('groups', touched);
    setGroups((prev) => prev.map((g) => (g.id === touched.id ? touched : g)));
  }, []);

  const deleteGroup = useCallback(async (groupId: string) => {
    const target = groups.find((g) => g.id === groupId);
    if (!target) return;
    const deleted = touchSyncMetadata({ ...target, isDeleted: true });
    await upsertEntity('groups', deleted);
    setGroups((prev) => prev.map((g) => (g.id === groupId ? deleted : g)));
  }, [groups]);

  const updateGroupExpense = useCallback(async (expense: GroupExpense) => {
    const touched = touchSyncMetadata(expense);
    await upsertEntity('groupExpenses', touched);
    setGroupExpenses((prev) => prev.map((e) => (e.id === touched.id ? touched : e)));
  }, []);

  const deleteGroupExpense = useCallback(
    async (expenseId: string) => {
      const target = groupExpenses.find((e) => e.id === expenseId);
      if (!target) return;
      const deleted = touchSyncMetadata({ ...target, isDeleted: true });
      await upsertEntity('groupExpenses', deleted);
      setGroupExpenses((prev) => prev.map((e) => (e.id === expenseId ? deleted : e)));
      if (target.linkedTransactionId) {
        await deleteTransaction(target.linkedTransactionId);
      }
    },
    [deleteTransaction, groupExpenses]
  );

  const updateLoan = useCallback(async (loan: Loan) => {
    const touched = touchSyncMetadata(loan);
    await upsertEntity('loans', touched);
    setLoans((prev) => prev.map((l) => (l.id === touched.id ? touched : l)));
  }, []);

  const deleteLoan = useCallback(async (loanId: string) => {
    const target = loans.find((l) => l.id === loanId);
    if (!target) return;
    const deleted = touchSyncMetadata({ ...target, isDeleted: true });
    await upsertEntity('loans', deleted);
    setLoans((prev) => prev.map((l) => (l.id === loanId ? deleted : l)));
  }, [loans]);

  const deleteGoal = useCallback(async (goalId: string) => {
    const target = goals.find((g) => g.id === goalId);
    if (!target) return;
    const deleted = touchSyncMetadata({ ...target, isDeleted: true });
    await upsertEntity('goals', deleted);
    setGoals((prev) => prev.map((g) => (g.id === goalId ? deleted : g)));
  }, [goals]);

  const deleteAsset = useCallback(async (assetId: string) => {
    const target = assets.find((a) => a.id === assetId);
    if (!target) return;
    const deleted = touchSyncMetadata({ ...target, isDeleted: true });
    await upsertEntity('assets', deleted);
    setAssets((prev) => prev.map((a) => (a.id === assetId ? deleted : a)));
  }, [assets]);

  const deleteRule = useCallback(async (ruleId: string) => {
    const target = rules.find((r) => r.id === ruleId);
    if (!target) return;
    const deleted = touchSyncMetadata({ ...target, isDeleted: true });
    await upsertEntity('rules', deleted);
    setRules((prev) => prev.map((r) => (r.id === ruleId ? deleted : r)));
  }, [rules]);

  const value = useMemo<AppContextValue>(
    () => ({
      isLoading,
      dedupeSecret,
      settings,
      accounts,
      categories,
      transactions,
      groups,
      groupExpenses,
      groupSettlements,
      loans,
      loanInstallments,
      budgets,
      recurringItems,
      goals,
      assets,
      rules,
      completeOnboarding,
      updateSettings,
      addAccount,
      updateAccount,
      deleteAccount,
      addCategory,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      addGroup,
      updateGroup,
      deleteGroup,
      addGroupExpense,
      updateGroupExpense,
      deleteGroupExpense,
      settleGroupDebt,
      addLoan,
      updateLoan,
      deleteLoan,
      markInstallmentPaid,
      applyLoanPrepayment,
      addBudget,
      deleteBudget,
      addRecurringItem,
      postRecurringItem,
      buildBackupPayload,
      restoreBackupPayload,
      resetAppData,
      importTransactionsBatch,
      addGoal,
      contributeToGoal,
      deleteGoal,
      addAsset,
      deleteAsset,
      addRule,
      toggleRule,
      deleteRule,
      importSplitwiseGroup,
      exportSyncDelta,
      mergeSyncDelta,
    }),
    [
      isLoading,
      dedupeSecret,
      settings,
      accounts,
      categories,
      transactions,
      groups,
      groupExpenses,
      groupSettlements,
      loans,
      loanInstallments,
      budgets,
      recurringItems,
      goals,
      assets,
      rules,
      completeOnboarding,
      updateSettings,
      addAccount,
      updateAccount,
      deleteAccount,
      addCategory,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      addGroup,
      updateGroup,
      deleteGroup,
      addGroupExpense,
      updateGroupExpense,
      deleteGroupExpense,
      settleGroupDebt,
      addLoan,
      updateLoan,
      deleteLoan,
      markInstallmentPaid,
      applyLoanPrepayment,
      addBudget,
      deleteBudget,
      addRecurringItem,
      postRecurringItem,
      buildBackupPayload,
      restoreBackupPayload,
      resetAppData,
      importTransactionsBatch,
      addGoal,
      contributeToGoal,
      deleteGoal,
      addAsset,
      deleteAsset,
      addRule,
      toggleRule,
      deleteRule,
      importSplitwiseGroup,
      exportSyncDelta,
      mergeSyncDelta,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useAppStore(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useAppStore must be used inside AppProvider');
  return ctx;
}

