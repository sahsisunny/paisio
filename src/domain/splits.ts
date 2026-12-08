import { Group, GroupExpense, GroupSettlement, SplitMethod, SplitShare } from './types';

export interface SplitInput {
  memberId: string;
  /** Used for 'exact' (minor units), 'percentage' (0-100), or 'shares' (weight). Ignored for 'equal'. */
  value?: number;
}

/**
 * Calculates exact minor-unit shares for a group expense.
 * Guarantees that sum(shareMinor) === totalMinor by distributing any rounding remainder
 * deterministically (1 minor unit to the first N participants).
 */
export function calculateSplitShares(
  totalMinor: number,
  method: SplitMethod,
  participants: SplitInput[]
): SplitShare[] {
  if (participants.length === 0) {
    throw new Error('At least one participant is required for a split');
  }
  if (totalMinor < 0) {
    throw new Error('Split total cannot be negative');
  }

  if (method === 'equal') {
    const count = participants.length;
    const base = Math.floor(totalMinor / count);
    let remainder = totalMinor - base * count;
    return participants.map((p) => {
      const extra = remainder > 0 ? 1 : 0;
      if (remainder > 0) remainder -= 1;
      return {
        memberId: p.memberId,
        shareMinor: base + extra,
        inputValue: 1,
      };
    });
  }

  if (method === 'exact') {
    const sum = participants.reduce((acc, p) => acc + Math.round(p.value ?? 0), 0);
    if (sum !== totalMinor) {
      throw new Error(`Exact split sum (${sum}) must equal total (${totalMinor})`);
    }
    return participants.map((p) => {
      const val = Math.round(p.value ?? 0);
      return {
        memberId: p.memberId,
        shareMinor: val,
        inputValue: val,
      };
    });
  }

  if (method === 'percentage') {
    const pctSum = participants.reduce((acc, p) => acc + (p.value ?? 0), 0);
    if (Math.abs(pctSum - 100) > 0.01) {
      throw new Error(`Percentage split must sum to 100 (got ${pctSum})`);
    }
    const raw = participants.map((p) => ({
      memberId: p.memberId,
      pct: p.value ?? 0,
      exact: (totalMinor * (p.value ?? 0)) / 100,
    }));
    const floored = raw.map((r) => Math.floor(r.exact));
    let remainder = totalMinor - floored.reduce((a, b) => a + b, 0);
    // Distribute remainder to largest fractional parts
    const indices = raw
      .map((r, i) => ({ i, frac: r.exact - floored[i] }))
      .sort((a, b) => b.frac - a.frac);
    for (let k = 0; k < remainder; k++) {
      floored[indices[k % indices.length].i] += 1;
    }
    return raw.map((r, i) => ({
      memberId: r.memberId,
      shareMinor: floored[i],
      inputValue: r.pct,
    }));
  }

  // 'shares'
  const totalWeight = participants.reduce((acc, p) => acc + Math.max(0, p.value ?? 0), 0);
  if (totalWeight <= 0) {
    throw new Error('Total shares weight must be greater than zero');
  }
  const raw = participants.map((p) => {
    const w = Math.max(0, p.value ?? 0);
    return {
      memberId: p.memberId,
      w,
      exact: (totalMinor * w) / totalWeight,
    };
  });
  const floored = raw.map((r) => Math.floor(r.exact));
  let remainder = totalMinor - floored.reduce((a, b) => a + b, 0);
  const indices = raw
    .map((r, i) => ({ i, frac: r.exact - floored[i] }))
    .sort((a, b) => b.frac - a.frac);
  for (let k = 0; k < remainder; k++) {
    floored[indices[k % indices.length].i] += 1;
  }
  return raw.map((r, i) => ({
    memberId: r.memberId,
    shareMinor: floored[i],
    inputValue: r.w,
  }));
}

export interface MemberBalance {
  memberId: string;
  memberName: string;
  isSelf: boolean;
  /** Positive means others owe this member; negative means this member owes others */
  netBalanceMinor: number;
  totalPaidMinor: number;
  totalShareMinor: number;
}

export interface SimplifiedDebt {
  fromMemberId: string;
  fromMemberName: string;
  toMemberId: string;
  toMemberName: string;
  amountMinor: number;
}

/**
 * Computes net balances for every member in a group across expenses and settlements.
 */
export function computeGroupBalances(
  group: Group,
  expenses: GroupExpense[],
  settlements: GroupSettlement[]
): MemberBalance[] {
  const map = new Map<string, MemberBalance>();
  for (const m of group.members) {
    map.set(m.id, {
      memberId: m.id,
      memberName: m.name,
      isSelf: m.isSelf,
      netBalanceMinor: 0,
      totalPaidMinor: 0,
      totalShareMinor: 0,
    });
  }

  for (const exp of expenses) {
    if (exp.isDeleted || exp.groupId !== group.id) continue;
    const payer = map.get(exp.paidByMemberId);
    if (payer) {
      payer.netBalanceMinor += exp.totalMinor;
      payer.totalPaidMinor += exp.totalMinor;
    }
    for (const s of exp.shares) {
      const participant = map.get(s.memberId);
      if (participant) {
        participant.netBalanceMinor -= s.shareMinor;
        participant.totalShareMinor += s.shareMinor;
      }
    }
  }

  for (const st of settlements) {
    if (st.isDeleted || st.groupId !== group.id) continue;
    const from = map.get(st.fromMemberId);
    const to = map.get(st.toMemberId);
    // When 'from' pays 'to', 'from's debt decreases (netBalance increases) and 'to's credit decreases
    if (from) from.netBalanceMinor += st.amountMinor;
    if (to) to.netBalanceMinor -= st.amountMinor;
  }

  return Array.from(map.values());
}

/**
 * Greedy minimum-transfer debt simplification algorithm.
 */
export function simplifyGroupDebts(balances: MemberBalance[]): SimplifiedDebt[] {
  const debtors = balances
    .filter((b) => b.netBalanceMinor < 0)
    .map((b) => ({ ...b, remaining: -b.netBalanceMinor }))
    .sort((a, b) => b.remaining - a.remaining);

  const creditors = balances
    .filter((b) => b.netBalanceMinor > 0)
    .map((b) => ({ ...b, remaining: b.netBalanceMinor }))
    .sort((a, b) => b.remaining - a.remaining);

  const transfers: SimplifiedDebt[] = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const d = debtors[i];
    const c = creditors[j];
    const amt = Math.min(d.remaining, c.remaining);

    if (amt > 0) {
      transfers.push({
        fromMemberId: d.memberId,
        fromMemberName: d.memberName,
        toMemberId: c.memberId,
        toMemberName: c.memberName,
        amountMinor: amt,
      });
    }

    d.remaining -= amt;
    c.remaining -= amt;
    if (d.remaining === 0) i++;
    if (c.remaining === 0) j++;
  }

  return transfers;
}

/**
 * Computes direct person-to-person pairwise debts (when "Simplify group debts" is OFF).
 */
export function computePairwiseGroupDebts(
  group: Group,
  expenses: GroupExpense[],
  settlements: GroupSettlement[]
): SimplifiedDebt[] {
  const nameById = new Map(group.members.map((m) => [m.id, m.name]));
  const pairNet = new Map<string, number>();

  const addFlow = (fromId: string, toId: string, amount: number) => {
    if (fromId === toId || amount === 0) return;
    const [a, b] = fromId < toId ? [fromId, toId] : [toId, fromId];
    const sign = fromId < toId ? 1 : -1;
    const key = `${a}|${b}`;
    pairNet.set(key, (pairNet.get(key) ?? 0) + sign * amount);
  };

  for (const exp of expenses) {
    if (exp.isDeleted || exp.groupId !== group.id) continue;
    for (const sh of exp.shares) {
      if (sh.memberId !== exp.paidByMemberId && sh.shareMinor > 0) {
        addFlow(sh.memberId, exp.paidByMemberId, sh.shareMinor);
      }
    }
  }

  for (const stl of settlements) {
    if (stl.isDeleted || stl.groupId !== group.id) continue;
    // stl.fromMemberId paid stl.toMemberId, reducing debt from->to
    addFlow(stl.fromMemberId, stl.toMemberId, -stl.amountMinor);
  }

  const debts: SimplifiedDebt[] = [];
  for (const [key, net] of pairNet.entries()) {
    if (net === 0) continue;
    const [a, b] = key.split('|');
    const fromMemberId = net > 0 ? a : b;
    const toMemberId = net > 0 ? b : a;
    debts.push({
      fromMemberId,
      fromMemberName: nameById.get(fromMemberId) ?? 'Member',
      toMemberId,
      toMemberName: nameById.get(toMemberId) ?? 'Member',
      amountMinor: Math.abs(net),
    });
  }

  return debts.sort((x, y) => y.amountMinor - x.amountMinor);
}

/**
 * PRD Decision #4: "My share" is the default personal-spending view; "Cash paid" is secondary.
 */
export function computeSelfGroupSpendMetrics(
  group: Group,
  expenses: GroupExpense[]
): { myShareMinor: number; cashPaidMinor: number } {
  const selfMember = group.members.find((m) => m.isSelf);
  if (!selfMember) return { myShareMinor: 0, cashPaidMinor: 0 };

  let myShareMinor = 0;
  let cashPaidMinor = 0;

  for (const exp of expenses) {
    if (exp.isDeleted || exp.groupId !== group.id) continue;
    if (exp.paidByMemberId === selfMember.id) {
      cashPaidMinor += exp.totalMinor;
    }
    const selfShare = exp.shares.find((s) => s.memberId === selfMember.id);
    if (selfShare) {
      myShareMinor += selfShare.shareMinor;
    }
  }

  return { myShareMinor, cashPaidMinor };
}

