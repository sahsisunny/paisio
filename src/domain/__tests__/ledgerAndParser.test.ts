import {
  BACKUP_SCHEMA_VERSION,
  PaisioBackupPayload,
  decryptBackup,
  encryptBackup,
  exportTransactionsToCsv,
  parseCsvImport,
  parseSharedAlertToProposal,
} from '../backup';
import { checkForDuplicate, computeDedupeFingerprint } from '../dedupe';
import { computeCashFlow, computeTrendBuckets, getPeriodDateRange } from '../insights';
import { DEFAULT_CATEGORIES, createSyncMetadata } from '../ledger';
import { parseQuickAdd } from '../quickAddParser';
import { Transaction } from '../types';

describe('Ledger accounting, quick-add parser, dedupe & backup', () => {
  test('EMI principal and settlements are excluded from spending', () => {
    const txs: Transaction[] = [
      {
        ...createSyncMetadata('tx'),
        type: 'income',
        amountMinor: 5000000,
        currency: 'INR',
        accountId: 'acc1',
        dateISO: '2026-12-01',
        tags: [],
        paymentRail: 'neft_imps',
        source: 'manual',
      },
      {
        ...createSyncMetadata('tx'),
        type: 'expense',
        amountMinor: 200000,
        currency: 'INR',
        accountId: 'acc1',
        dateISO: '2026-12-02',
        tags: [],
        paymentRail: 'upi',
        source: 'manual',
      },
      {
        ...createSyncMetadata('tx'),
        type: 'emi_principal',
        amountMinor: 1000000,
        currency: 'INR',
        accountId: 'acc1',
        dateISO: '2026-12-03',
        tags: [],
        paymentRail: 'netbanking',
        source: 'loan_schedule',
      },
      {
        ...createSyncMetadata('tx'),
        type: 'settlement',
        amountMinor: 50000,
        currency: 'INR',
        accountId: 'acc1',
        dateISO: '2026-12-04',
        tags: [],
        paymentRail: 'upi',
        source: 'manual',
      },
      {
        ...createSyncMetadata('tx'),
        type: 'refund',
        amountMinor: 50000,
        currency: 'INR',
        accountId: 'acc1',
        dateISO: '2026-12-05',
        tags: [],
        paymentRail: 'upi',
        source: 'manual',
      },
    ];

    const cf = computeCashFlow(txs, '2026-12-01', '2026-12-31');
    expect(cf.incomeMinor).toBe(5000000);
    expect(cf.spendingMinor).toBe(150000); // 2000 - 500 refund; principal & settlement excluded
    expect(cf.excludedPrincipalMinor).toBe(1000000);
    expect(cf.excludedSettlementsMinor).toBe(50000);
  });

  test('quick-add parses natural language sentences accurately', () => {
    const q1 = parseQuickAdd('chai 25 cash');
    expect(q1.amountMinor).toBe(2500);
    expect(q1.paymentRail).toBe('cash');
    expect(q1.categoryId).toBe('cat_food');

    const q2 = parseQuickAdd('uber 340 upi #travel');
    expect(q2.amountMinor).toBe(34000);
    expect(q2.paymentRail).toBe('upi');
    expect(q2.categoryId).toBe('cat_transport');
    expect(q2.tags).toEqual(['travel']);

    const q3 = parseQuickAdd('dinner 1200 split with Rahul Priya');
    expect(q3.amountMinor).toBe(120000);
    expect(q3.splitWith).toEqual(['Rahul', 'Priya']);

    const q4 = parseQuickAdd('salary 85000 hdfc');
    expect(q4.type).toBe('income');
    expect(q4.amountMinor).toBe(8500000);

    const q5 = parseQuickAdd('flight 4500 2026-12-25');
    expect(q5.amountMinor).toBe(450000);
    expect(q5.dateISO).toBe('2026-12-25');

    const q6 = parseQuickAdd('chai 25 yesterday');
    expect(q6.dateISO < new Date().toISOString().slice(0, 10)).toBe(true);
    expect(q6.isValid).toBe(true);
  });

  test('quick-add validates invalid inputs and matches context accounts', () => {
    const accounts = [
      { id: 'acc_hdfc', name: 'HDFC Bank', type: 'bank' as const, isArchived: false },
      { id: 'acc_cash', name: 'Cash Wallet', type: 'cash' as const, isArchived: false },
    ];

    const missingAmount = parseQuickAdd('chai', { accounts });
    expect(missingAmount.isValid).toBe(false);
    expect(missingAmount.issues.length).toBeGreaterThan(0);

    const negativeAmount = parseQuickAdd('chai -50', { accounts });
    expect(negativeAmount.isValid).toBe(false);
    expect(negativeAmount.issues[0]).toMatch(/greater than 0/i);

    const invalidDate = parseQuickAdd('chai 25 2026-02-30', { accounts });
    expect(invalidDate.isValid).toBe(false);
    expect(invalidDate.issues[0]).toMatch(/invalid date/i);

    const incompleteSplit = parseQuickAdd('dinner 500 split with', { accounts });
    expect(incompleteSplit.isValid).toBe(false);
    expect(incompleteSplit.issues[0]).toMatch(/split with/i);

    const matchedAcc = parseQuickAdd('salary 50k hdfc', { accounts });
    expect(matchedAcc.isValid).toBe(true);
    expect(matchedAcc.accountId).toBe('acc_hdfc');
    expect(matchedAcc.type).toBe('income');

    const transfer = parseQuickAdd('transfer 2000 hdfc to cash', { accounts });
    expect(transfer.isValid).toBe(true);
    expect(transfer.type).toBe('transfer');
    expect(transfer.accountId).toBe('acc_hdfc');
    expect(transfer.toAccountId).toBe('acc_cash');

    const mathAdd = parseQuickAdd('lunch 250+120 upi', { accounts });
    expect(mathAdd.isValid).toBe(true);
    expect(mathAdd.amountMinor).toBe(37000);

    const mathDiv = parseQuickAdd('dinner 1200/3 cash', { accounts });
    expect(mathDiv.isValid).toBe(true);
    expect(mathDiv.amountMinor).toBe(40000);
  });

  test('dedupe detects exact duplicates using backed-up secret', () => {
    const secret = 'test-secret-123';
    const fp = computeDedupeFingerprint(secret, {
      amountMinor: 45000,
      dateISO: new Date().toISOString().slice(0, 10),
      type: 'expense',
      rail: 'upi',
      merchant: 'Swiggy',
    });

    const existing: Transaction[] = [
      {
        ...createSyncMetadata('tx'),
        type: 'expense',
        amountMinor: 45000,
        currency: 'INR',
        accountId: 'acc1',
        merchant: 'Swiggy',
        dateISO: new Date().toISOString().slice(0, 10),
        tags: [],
        paymentRail: 'upi',
        source: 'manual',
        dedupeFingerprint: fp,
      },
    ];

    const prop = parseSharedAlertToProposal(
      'INR 450.00 debited to Swiggy via UPI',
      secret,
      existing,
      'acc1'
    );
    expect(prop).not.toBeNull();
    expect(prop?.duplicateStatus).toBe('exact_duplicate');

    const uniqueCheck = checkForDuplicate(
      {
        fingerprint: 'different',
        amountMinor: 99900,
        dateISO: '2026-12-07',
        type: 'expense',
      },
      existing
    );
    expect(uniqueCheck.status).toBe('unique');
  });

  test('encrypted backup and CSV export/import roundtrip without data loss', () => {
    const tx: Transaction = {
      ...createSyncMetadata('tx'),
      type: 'expense',
      amountMinor: 25000,
      currency: 'INR',
      accountId: 'acc_hdfc',
      categoryId: 'cat_food',
      merchant: 'Cafe',
      note: 'Coffee',
      tags: ['work', 'coffee'],
      dateISO: '2026-12-07',
      paymentRail: 'upi',
      source: 'manual',
    };

    const payload: PaisioBackupPayload = {
      schemaVersion: BACKUP_SCHEMA_VERSION,
      app: 'paisio',
      exportedAt: '2026-12-07T00:00:00Z',
      dedupeSecret: 'sec_abc',
      includeAttachments: true,
      data: {
        accounts: [],
        categories: DEFAULT_CATEGORIES,
        transactions: [tx],
        groups: [],
        groupExpenses: [],
        groupSettlements: [],
        loans: [],
        loanInstallments: [],
        budgets: [],
        recurringItems: [],
      },
    };

    const encrypted = encryptBackup(payload, 'mySecretPass');
    expect(() => decryptBackup(encrypted, 'wrongPass')).toThrow();
    const decrypted = decryptBackup(encrypted, 'mySecretPass');
    expect(decrypted.dedupeSecret).toBe('sec_abc');
    expect(decrypted.data.transactions[0].amountMinor).toBe(25000);

    const csv = exportTransactionsToCsv([tx]);
    const preview = parseCsvImport(csv, 'acc_hdfc');
    expect(preview.validTransactions).toHaveLength(1);
    expect(preview.validTransactions[0].merchant).toBe('Cafe');
    expect(preview.validTransactions[0].tags).toEqual(['work', 'coffee']);
  });

  test('computes daily, weekly, and monthly trend buckets accurately', () => {
    const txs: Transaction[] = [
      {
        ...createSyncMetadata('tx'),
        type: 'expense',
        amountMinor: 50000,
        currency: 'INR',
        accountId: 'acc1',
        dateISO: '2026-12-07',
        tags: [],
        paymentRail: 'upi',
        source: 'manual',
      },
      {
        ...createSyncMetadata('tx'),
        type: 'income',
        amountMinor: 200000,
        currency: 'INR',
        accountId: 'acc1',
        dateISO: '2026-12-07',
        tags: [],
        paymentRail: 'neft_imps',
        source: 'manual',
      },
    ];
    const daily = computeTrendBuckets(txs, 'daily', '2026-12-07');
    expect(daily).toHaveLength(7);
    expect(daily[daily.length - 1].spendingMinor).toBe(50000);
    expect(daily[daily.length - 1].incomeMinor).toBe(200000);

    const monthly = computeTrendBuckets(txs, 'monthly', '2026-12-07');
    expect(monthly).toHaveLength(6);
    expect(monthly[monthly.length - 1].label).toBe('Dec');

    const range = getPeriodDateRange('yearly', '2026-12-07');
    expect(range.startISO).toBe('2026-01-01');
    expect(range.endISO).toBe('2026-12-31');
  });
});

