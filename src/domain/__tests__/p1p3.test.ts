import { createSyncMetadata } from '../ledger';
import {
  applyCategorizationRules,
  computeDebtToIncome,
  computeFullNetWorth,
  convertMinorCurrency,
  createSyncDeltaBundle,
  detectSubscriptions,
  generateHtmlReport,
  generateLocalSuggestions,
  generatePrintableRecoveryKey,
  mergeByHlc,
  parseSplitwiseCsv,
  simulateDebtStrategy,
} from '../p2Features';
import { CategorizationRule, Loan, ManualAsset, Transaction } from '../types';

describe('P1-P3 Features: Rules, Parser Packs, Assets, Strategies, Subscriptions & Sync', () => {
  test('categorization rules auto-assign category and tags', () => {
    const rules: CategorizationRule[] = [
      {
        ...createSyncMetadata('rule'),
        name: 'Swiggy Rule',
        matchField: 'merchant',
        matchPattern: 'swiggy',
        assignCategoryId: 'cat_food',
        assignTags: ['delivery'],
        isActive: true,
      },
    ];
    const res = applyCategorizationRules({ merchant: 'Swiggy Instamart', tags: ['lunch'] }, rules);
    expect(res.categoryId).toBe('cat_food');
    expect(res.tags).toEqual(['lunch', 'delivery']);
  });

  test('subscription detection, local suggestions & Splitwise CSV import', () => {
    const txs: Transaction[] = [
      {
        ...createSyncMetadata('tx'),
        type: 'expense',
        amountMinor: 64900,
        currency: 'INR',
        accountId: 'a1',
        merchant: 'Netflix',
        dateISO: '2026-10-05',
        tags: [],
        paymentRail: 'card',
        source: 'manual',
      },
      {
        ...createSyncMetadata('tx'),
        type: 'expense',
        amountMinor: 64900,
        currency: 'INR',
        accountId: 'a1',
        merchant: 'Netflix',
        dateISO: '2026-11-05',
        tags: [],
        paymentRail: 'card',
        source: 'manual',
      },
    ];
    const subs = detectSubscriptions(txs);
    expect(subs).toHaveLength(1);
    expect(subs[0].estimatedAnnualMinor).toBe(64900 * 12);

    const sugs = generateLocalSuggestions(txs, [], subs);
    expect(sugs.length).toBeGreaterThan(0);

    const sw = parseSplitwiseCsv('Date,Description,Category,Cost\n2026-12-01,Cab,Transport,450', 'Trip');
    expect(sw.expenses).toHaveLength(1);
    expect(sw.expenses[0].totalMinor).toBe(45000);
  });

  test('printable recovery key, HTML report & HLC sync delta merge', () => {
    const key = generatePrintableRecoveryKey('sec_abcdef1234567890');
    expect(key.split('-')).toHaveLength(6);

    const html = generateHtmlReport({
      title: 'Test Report',
      netWorthMinor: 500000,
      incomeMinor: 100000,
      spendingMinor: 40000,
      loans: [],
    });
    expect(html).toContain('Test Report');

    const local = [{ ...createSyncMetadata('tx'), hlcTimestamp: '100:0:dev1', amountMinor: 100 }];
    const incoming = [{ ...local[0], hlcTimestamp: '200:0:dev2', amountMinor: 250 }];
    const merged = mergeByHlc(local, incoming);
    expect(merged[0].amountMinor).toBe(250);

    const bundle = createSyncDeltaBundle('dev1', '0', {
      accounts: [],
      transactions: [],
      groups: [],
      groupExpenses: [],
      groupSettlements: [],
      loans: [],
      loanInstallments: [],
      budgets: [],
      recurringItems: [],
      goals: [],
      assets: [],
      rules: [],
    });
    expect(bundle.format).toBe('paisio-sync-delta-v1');
  });
});

