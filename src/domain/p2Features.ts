import { computeNetWorth, NetWorthBreakdown } from './insights';
import { createSyncMetadata, generateId, getSpendingImpactMinor } from './ledger';
import { computeEmiMinor, getMonthlyRateDecimal } from './loans';
import { formatMoney, parseMoneyInput } from './money';
import { calculateSplitShares } from './splits';
import {
  Account,
  CategorizationRule,
  CurrencyCode,
  DebtStrategyResult,
  Group,
  GroupExpense,
  GroupMember,
  GroupSettlement,
  Loan,
  LoanInstallment,
  LocalSuggestion,
  ManualAsset,
  SubscriptionCandidate,
  SyncDeltaBundle,
  Transaction,
} from './types';

// --- P2: Multi-Currency Conversion ---

export const EXCHANGE_RATES_TO_INR: Record<string, number> = {
  INR: 1,
  USD: 84.5,
  EUR: 91.2,
  GBP: 107.4,
  AED: 23.0,
  SGD: 63.1,
};

export function convertMinorCurrency(
  amountMinor: number,
  from: CurrencyCode,
  to: CurrencyCode = 'INR'
): number {
  if (from === to) return amountMinor;
  const fromRate = EXCHANGE_RATES_TO_INR[from] ?? 1;
  const toRate = EXCHANGE_RATES_TO_INR[to] ?? 1;
  return Math.round((amountMinor * fromRate) / toRate);
}

// --- P2: Manual Assets & Fuller Net Worth ---

export interface FullNetWorthBreakdown extends NetWorthBreakdown {
  manualAssetsMinor: number;
  totalNetWorthWithAssetsMinor: number;
}

export function computeFullNetWorth(
  accounts: Account[],
  loans: Loan[],
  installmentsByLoan: Record<string, LoanInstallment[]>,
  assets: ManualAsset[]
): FullNetWorthBreakdown {
  const base = computeNetWorth(accounts, loans, installmentsByLoan);
  const manualAssetsMinor = assets
    .filter((a) => !a.isDeleted)
    .reduce((sum, a) => sum + convertMinorCurrency(a.valueMinor, a.currency, 'INR'), 0);

  return {
    ...base,
    manualAssetsMinor,
    totalNetWorthWithAssetsMinor: base.netWorthMinor + manualAssetsMinor,
  };
}

// --- P1: Rules Engine ---

export function applyCategorizationRules(
  txInput: { merchant?: string; note?: string; categoryId?: string; tags?: string[] },
  rules: CategorizationRule[]
): { categoryId: string; tags: string[] } {
  let categoryId = txInput.categoryId ?? 'cat_other';
  const tagSet = new Set(txInput.tags ?? []);

  for (const rule of rules) {
    if (rule.isDeleted || !rule.isActive) continue;
    const hay = (rule.matchField === 'merchant' ? txInput.merchant : txInput.note) ?? '';
    if (hay.toLowerCase().includes(rule.matchPattern.toLowerCase())) {
      categoryId = rule.assignCategoryId;
      for (const t of rule.assignTags) tagSet.add(t);
      break;
    }
  }

  return { categoryId, tags: Array.from(tagSet) };
}

// --- P1: Debt-to-Income (DTI) Ratio ---

export interface DebtToIncomeSummary {
  monthlyIncomeMinor: number;
  monthlyEmiMinor: number;
  dtiPercent: number;
  band: 'healthy' | 'moderate' | 'high';
}

export function computeDebtToIncome(
  transactions: Transaction[],
  loans: Loan[],
  monthPrefix: string
): DebtToIncomeSummary {
  const monthlyIncomeMinor = transactions
    .filter((t) => !t.isDeleted && t.type === 'income' && t.dateISO.startsWith(monthPrefix))
    .reduce((s, t) => s + t.amountMinor, 0);

  const monthlyEmiMinor = loans
    .filter((l) => !l.isDeleted && l.status === 'active' && l.direction === 'borrowed')
    .reduce(
      (s, l) =>
        s +
        computeEmiMinor(
          l.principalMinor,
          l.interestRatePct,
          l.rateUnit,
          l.tenureMonths,
          l.interestMethod
        ),
      0
    );

  const dtiPercent =
    monthlyIncomeMinor > 0 ? Math.round((monthlyEmiMinor / monthlyIncomeMinor) * 1000) / 10 : 0;
  const band = dtiPercent <= 30 ? 'healthy' : dtiPercent <= 45 ? 'moderate' : 'high';

  return { monthlyIncomeMinor, monthlyEmiMinor, dtiPercent, band };
}

// --- P2: Avalanche vs Snowball Debt Strategy Simulator ---

export function simulateDebtStrategy(
  loans: Loan[],
  installments: LoanInstallment[],
  extraMonthlyBudgetMinor: number,
  strategy: 'avalanche' | 'snowball'
): DebtStrategyResult {
  const activeBorrowed = loans.filter(
    (l) => !l.isDeleted && l.status === 'active' && l.direction === 'borrowed'
  );
  if (activeBorrowed.length === 0) {
    return { strategy, monthsToDebtFree: 0, totalInterestMinor: 0, payoffOrder: [] };
  }

  const states = activeBorrowed.map((l) => {
    const unpaid = installments.filter((i) => i.loanId === l.id && i.status !== 'paid');
    const remPrincipal =
      unpaid.length > 0
        ? unpaid.reduce((s, i) => s + i.principalMinor, 0)
        : l.principalMinor;
    const minEmi = computeEmiMinor(
      l.principalMinor,
      l.interestRatePct,
      l.rateUnit,
      l.tenureMonths,
      l.interestMethod
    );
    return {
      loanId: l.id,
      loanName: l.name,
      remaining: remPrincipal,
      monthlyRate: getMonthlyRateDecimal(l.interestRatePct, l.rateUnit),
      minEmi,
      paidOffMonth: 0,
    };
  });

  const payoffOrder: DebtStrategyResult['payoffOrder'] = [];
  let month = 0;
  let totalInterestMinor = 0;
  const maxMonths = 480;

  while (states.some((s) => s.remaining > 0) && month < maxMonths) {
    month++;
    // Sort active loans by strategy
    const active = states.filter((s) => s.remaining > 0);
    active.sort((a, b) =>
      strategy === 'avalanche' ? b.monthlyRate - a.monthlyRate : a.remaining - b.remaining
    );

    let extraPool = extraMonthlyBudgetMinor;

    for (const s of active) {
      const interest = Math.round(s.remaining * s.monthlyRate);
      totalInterestMinor += interest;
      let payment = Math.min(s.remaining + interest, s.minEmi);
      s.remaining = Math.max(0, s.remaining + interest - payment);
      if (s.remaining === 0 && s.paidOffMonth === 0) {
        s.paidOffMonth = month;
        payoffOrder.push({ loanId: s.loanId, loanName: s.loanName, payoffMonth: month });
      }
    }

    // Apply extra snowball/avalanche pool to the priority loan(s)
    for (const s of active) {
      if (extraPool <= 0) break;
      if (s.remaining <= 0) continue;
      const apply = Math.min(s.remaining, extraPool);
      s.remaining -= apply;
      extraPool -= apply;
      if (s.remaining === 0 && s.paidOffMonth === 0) {
        s.paidOffMonth = month;
        payoffOrder.push({ loanId: s.loanId, loanName: s.loanName, payoffMonth: month });
      }
    }
  }

  return {
    strategy,
    monthsToDebtFree: month,
    totalInterestMinor,
    payoffOrder,
  };
}

// --- P2: Subscription Detection ---

export function detectSubscriptions(transactions: Transaction[]): SubscriptionCandidate[] {
  const byMerchant = new Map<string, Transaction[]>();
  for (const tx of transactions) {
    if (tx.isDeleted || tx.type !== 'expense' || !tx.merchant) continue;
    const key = tx.merchant.trim().toLowerCase();
    const list = byMerchant.get(key) ?? [];
    list.push(tx);
    byMerchant.set(key, list);
  }

  const candidates: SubscriptionCandidate[] = [];
  for (const [, list] of byMerchant.entries()) {
    if (list.length < 2) continue;
    const sorted = [...list].sort((a, b) => a.dateISO.localeCompare(b.dateISO));
    const lastAmt = sorted[sorted.length - 1].amountMinor;
    const sameAmtCount = sorted.filter((t) => Math.abs(t.amountMinor - lastAmt) <= 100).length;
    if (sameAmtCount < 2) continue;

    const firstMs = new Date(sorted[0].dateISO).getTime();
    const lastMs = new Date(sorted[sorted.length - 1].dateISO).getTime();
    const avgGapDays = Math.max(
      1,
      Math.round((lastMs - firstMs) / (1000 * 60 * 60 * 24) / (sorted.length - 1))
    );

    if (avgGapDays >= 20 && avgGapDays <= 35) {
      candidates.push({
        merchant: sorted[sorted.length - 1].merchant ?? 'Subscription',
        amountMinor: lastAmt,
        cadenceDays: avgGapDays,
        occurrences: sorted.length,
        estimatedAnnualMinor: lastAmt * 12,
        lastDateISO: sorted[sorted.length - 1].dateISO,
      });
    }
  }

  return candidates.sort((a, b) => b.estimatedAnnualMinor - a.estimatedAnnualMinor);
}

// --- P2: On-Device Local Suggestions ---

export function generateLocalSuggestions(
  transactions: Transaction[],
  loans: Loan[],
  subs: SubscriptionCandidate[]
): LocalSuggestion[] {
  const suggestions: LocalSuggestion[] = [];

  if (subs.length > 0) {
    const annualTotal = subs.reduce((s, x) => s + x.estimatedAnnualMinor, 0);
    suggestions.push({
      id: 'sug_subs',
      kind: 'subscription',
      title: `${subs.length} recurring subscription(s) detected`,
      detail: `Estimated ${formatMoney(annualTotal)}/year across ${subs.map((s) => s.merchant).join(', ')}.`,
    });
  }

  const highRateLoan = loans
    .filter((l) => !l.isDeleted && l.status === 'active' && l.direction === 'borrowed')
    .sort((a, b) => b.interestRatePct - a.interestRatePct)[0];
  if (highRateLoan && highRateLoan.interestRatePct >= 12) {
    suggestions.push({
      id: 'sug_debt',
      kind: 'debt',
      title: `High-interest loan: ${highRateLoan.name}`,
      detail: `At ${highRateLoan.interestRatePct}%, prioritizing prepayments here yields the fastest interest savings.`,
    });
  }

  const expenses = transactions.filter((t) => !t.isDeleted && getSpendingImpactMinor(t) > 0);
  if (expenses.length >= 3) {
    const avg = expenses.reduce((s, t) => s + t.amountMinor, 0) / expenses.length;
    const spike = expenses.find((t) => t.amountMinor > avg * 2.5);
    if (spike) {
      suggestions.push({
        id: 'sug_spike',
        kind: 'spike',
        title: `Large expense noticed: ${spike.merchant ?? 'Entry'}`,
        detail: `${formatMoney(spike.amountMinor)} is over 2.5× your average transaction size.`,
      });
    }
  }

  return suggestions;
}

// --- P2: Splitwise CSV Import ---

function splitCsvRow(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function mapSplitwiseCategory(raw: string): string {
  const s = raw.toLowerCase();
  if (s.includes('grocer')) return 'cat_groceries';
  if (s.includes('dining') || s.includes('food') || s.includes('restaurant')) return 'cat_food';
  if (s.includes('phone') || s.includes('internet') || s.includes('tv') || s.includes('util')) {
    return 'cat_bills';
  }
  if (s.includes('movie') || s.includes('entertain')) return 'cat_entertainment';
  if (s.includes('cloth') || s.includes('shop') || s.includes('household')) return 'cat_shopping';
  if (s.includes('maint') || s.includes('bicycle') || s.includes('transport')) return 'cat_transport';
  return 'cat_other';
}

export function parseSplitwiseCsv(
  csvText: string,
  groupName = 'Splitwise Import'
): { group: Group; expenses: GroupExpense[]; settlements: GroupSettlement[] } {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const headerCols = lines.length > 0 ? splitCsvRow(lines[0]) : [];
  const hasMemberCols = headerCols.length > 5;
  const hasCurrencyCol =
    headerCols.length > 4 && headerCols[4].toLowerCase() === 'currency';

  const members: GroupMember[] = hasMemberCols
    ? headerCols
        .slice(5)
        .filter((name) => name.length > 0)
        .map((name, idx) => ({
          id: `sw_mem_${idx}`,
          name,
          isSelf: name.toLowerCase() === 'you' || (idx === 0 && !headerCols.slice(5).some((n) => n.toLowerCase() === 'you')),
        }))
    : [
        { id: 'sw_self', name: 'You', isSelf: true },
        { id: 'sw_other', name: 'Group Members', isSelf: false },
      ];

  const group: Group = {
    ...createSyncMetadata('grp'),
    name: groupName,
    emoji: '🧾',
    category: 'other',
    defaultSplitMethod: hasMemberCols ? 'exact' : 'equal',
    members,
  };

  const expenses: GroupExpense[] = [];
  const settlements: GroupSettlement[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvRow(lines[i]);
    if (cols.length < 4) continue;

    const dateISO = cols[0].slice(0, 10) || new Date().toISOString().slice(0, 10);
    const title = cols[1] || 'Splitwise Expense';
    if (title.toLowerCase() === 'total balance') continue;

    const rawCategory = cols[2] || '';
    const costNum = parseFloat(cols[3].replace(/,/g, ''));
    const costMinor = Number.isFinite(costNum) ? Math.round(costNum * 100) : (parseMoneyInput(cols[3]) ?? 0);
    const currency = hasCurrencyCol && cols[4] ? cols[4] : 'INR';

    if (hasMemberCols) {
      const impacts = members.map((m, idx) => {
        const rawVal = cols[5 + idx] ?? '0';
        const num = parseFloat(rawVal.replace(/,/g, ''));
        return {
          member: m,
          impactMinor: Number.isFinite(num) ? Math.round(num * 100) : 0,
        };
      });

      const pos = impacts
        .filter((x) => x.impactMinor > 0)
        .sort((a, b) => b.impactMinor - a.impactMinor);
      const neg = impacts.filter((x) => x.impactMinor < 0);

      if (pos.length === 0 || neg.length === 0) continue;

      if (rawCategory.toLowerCase() === 'payment' && pos.length === 1 && neg.length === 1) {
        settlements.push({
          ...createSyncMetadata('gstl'),
          groupId: group.id,
          fromMemberId: pos[0].member.id,
          toMemberId: neg[0].member.id,
          amountMinor: pos[0].impactMinor,
          currency,
          dateISO,
          note: title,
        });
        continue;
      }

      const sumPos = pos.reduce((s, p) => s + p.impactMinor, 0);
      const payer = pos[0].member;
      const effectiveTotal = pos.length === 1 && costMinor >= sumPos ? costMinor : sumPos;
      const payerOwnShare = pos.length === 1 ? effectiveTotal - sumPos : 0;

      const shares = [
        ...neg.map((n) => ({
          memberId: n.member.id,
          inputValue: -n.impactMinor / 100,
          shareMinor: -n.impactMinor,
        })),
        ...(payerOwnShare > 0
          ? [
              {
                memberId: payer.id,
                inputValue: payerOwnShare / 100,
                shareMinor: payerOwnShare,
              },
            ]
          : []),
      ];

      expenses.push({
        ...createSyncMetadata('gexp'),
        groupId: group.id,
        title,
        totalMinor: effectiveTotal,
        currency,
        paidByMemberId: payer.id,
        splitMethod: 'exact',
        shares,
        dateISO,
        categoryId: mapSplitwiseCategory(rawCategory),
      });
    } else {
      if (costMinor <= 0) continue;
      expenses.push({
        ...createSyncMetadata('gexp'),
        groupId: group.id,
        title,
        totalMinor: costMinor,
        currency,
        paidByMemberId: 'sw_self',
        splitMethod: 'equal',
        shares: calculateSplitShares(costMinor, 'equal', [
          { memberId: 'sw_self' },
          { memberId: 'sw_other' },
        ]),
        dateISO,
        categoryId: mapSplitwiseCategory(rawCategory),
      });
    }
  }

  return { group, expenses, settlements };
}

// --- P1: Printable Recovery Key ---

export function generatePrintableRecoveryKey(dedupeSecret: string): string {
  const raw = dedupeSecret.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().padEnd(24, 'P');
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}-${raw.slice(12, 16)}-${raw.slice(16, 20)}-${raw.slice(20, 24)}`;
}

// --- P2: Printable HTML Financial Report & Loan Statement ---

export function generateHtmlReport(params: {
  title: string;
  netWorthMinor: number;
  incomeMinor: number;
  spendingMinor: number;
  loans: Loan[];
}): string {
  const loanRows = params.loans
    .filter((l) => !l.isDeleted)
    .map(
      (l) =>
        `<tr><td>${l.name}</td><td>${l.direction}</td><td>${formatMoney(l.principalMinor)}</td><td>${l.interestRatePct}%</td><td>${l.status}</td></tr>`
    )
    .join('');

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>${params.title}</title>
<style>body{font-family:system-ui,sans-serif;padding:24px;color:#0f172a}table{width:100%;border-collapse:collapse;margin-top:16px}th,td{border:1px solid #cbd5e1;padding:8px;text-align:left}</style>
</head><body>
<h1>${params.title}</h1>
<p>Generated on ${new Date().toISOString().slice(0, 10)} · Paisio Local-First Ledger</p>
<ul>
  <li><strong>Net Worth:</strong> ${formatMoney(params.netWorthMinor)}</li>
  <li><strong>Monthly Income:</strong> ${formatMoney(params.incomeMinor)}</li>
  <li><strong>Monthly Spending:</strong> ${formatMoney(params.spendingMinor)}</li>
</ul>
<h2>Loan Statement</h2>
<table><thead><tr><th>Name</th><th>Direction</th><th>Principal</th><th>Rate</th><th>Status</th></tr></thead>
<tbody>${loanRows || '<tr><td colspan="5">No loans</td></tr>'}</tbody></table>
</body></html>`;
}

// --- P3: Sync Delta Bundle ---

export function createSyncDeltaBundle(
  deviceId: string,
  sinceHlc: string,
  entities: SyncDeltaBundle['entities']
): SyncDeltaBundle {
  return {
    format: 'paisio-sync-delta-v1',
    sourceDeviceId: deviceId,
    exportedAt: new Date().toISOString(),
    sinceHlc,
    entities,
  };
}

export function mergeByHlc<T extends { id: string; hlcTimestamp: string }>(
  local: T[],
  incoming: T[]
): T[] {
  const map = new Map<string, T>();
  for (const item of local) map.set(item.id, item);
  for (const item of incoming) {
    const existing = map.get(item.id);
    if (!existing || item.hlcTimestamp > existing.hlcTimestamp) {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values());
}

