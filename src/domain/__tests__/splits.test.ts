import { createSyncMetadata } from '../ledger';
import {
  calculateSplitShares,
  computeGroupBalances,
  computeSelfGroupSpendMetrics,
  simplifyGroupDebts,
} from '../splits';
import { Group, GroupExpense, GroupSettlement } from '../types';

describe('Group splits, balances & debt simplification', () => {
  test('equal split distributes odd paise remainder accurately', () => {
    const shares = calculateSplitShares(10000, 'equal', [
      { memberId: 'a' },
      { memberId: 'b' },
      { memberId: 'c' },
    ]);
    expect(shares.map((s) => s.shareMinor)).toEqual([3334, 3333, 3333]);
    expect(shares.reduce((sum, s) => sum + s.shareMinor, 0)).toBe(10000);
  });

  test('percentage and shares splits sum exactly to totalMinor', () => {
    const pctShares = calculateSplitShares(10001, 'percentage', [
      { memberId: 'a', value: 50 },
      { memberId: 'b', value: 30 },
      { memberId: 'c', value: 20 },
    ]);
    expect(pctShares.reduce((s, x) => s + x.shareMinor, 0)).toBe(10001);

    const weightShares = calculateSplitShares(10000, 'shares', [
      { memberId: 'a', value: 2 },
      { memberId: 'b', value: 1 },
    ]);
    expect(weightShares.reduce((s, x) => s + x.shareMinor, 0)).toBe(10000);
    expect(weightShares[0].shareMinor).toBe(6667);
  });

  test('simplifies group debts and clears after settlement', () => {
    const group: Group = {
      ...createSyncMetadata('grp'),
      name: 'Goa',
      emoji: '🏖️',
      category: 'trip',
      defaultSplitMethod: 'equal',
      members: [
        { id: 'self', name: 'You', isSelf: true },
        { id: 'r', name: 'Rahul', isSelf: false },
        { id: 'p', name: 'Priya', isSelf: false },
      ],
    };

    const exp: GroupExpense = {
      ...createSyncMetadata('gexp'),
      groupId: group.id,
      title: 'Hotel',
      totalMinor: 300000,
      currency: 'INR',
      paidByMemberId: 'self',
      splitMethod: 'equal',
      shares: calculateSplitShares(300000, 'equal', [
        { memberId: 'self' },
        { memberId: 'r' },
        { memberId: 'p' },
      ]),
      dateISO: '2026-12-01',
      categoryId: 'cat_travel',
    };

    const metrics = computeSelfGroupSpendMetrics(group, [exp]);
    expect(metrics.myShareMinor).toBe(100000);
    expect(metrics.cashPaidMinor).toBe(300000);

    const balances = computeGroupBalances(group, [exp], []);
    const debts = simplifyGroupDebts(balances);
    expect(debts).toHaveLength(2);
    expect(debts.reduce((s, d) => s + d.amountMinor, 0)).toBe(200000);

    const settlements: GroupSettlement[] = debts.map((d) => ({
      ...createSyncMetadata('stl'),
      groupId: group.id,
      fromMemberId: d.fromMemberId,
      toMemberId: d.toMemberId,
      amountMinor: d.amountMinor,
      currency: 'INR',
      dateISO: '2026-12-02',
    }));

    const afterBalances = computeGroupBalances(group, [exp], settlements);
    expect(simplifyGroupDebts(afterBalances)).toHaveLength(0);
  });
});

