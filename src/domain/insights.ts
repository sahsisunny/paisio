import { getSpendingImpactMinor } from './ledger';
import {
  Account,
  Budget,
  Category,
  Group,
  GroupExpense,
  Loan,
  LoanInstallment,
  RecurrenceFrequency,
  Transaction,
} from './types';

export interface NetWorthBreakdown {
  liquidAssetsMinor: number;
  moneyLentOutstandingMinor: number;
  loansBorrowedOutstandingMinor: number;
  creditCardDuesMinor: number;
  netWorthMinor: number;
}

/**
 * Computes net worth across accounts, credit cards, borrowed loans, and money lent.
 */
export function computeNetWorth(
  accounts: Account[],
  loans: Loan[],
  installmentsByLoan: Record<string, LoanInstallment[]>
): NetWorthBreakdown {
  let liquidAssetsMinor = 0;
  let creditCardDuesMinor = 0;

  for (const acc of accounts) {
    if (acc.isDeleted || acc.isArchived) continue;
    if (acc.type === 'credit_card') {
      if (acc.balanceMinor < 0) {
        creditCardDuesMinor += Math.abs(acc.balanceMinor);
      } else {
        liquidAssetsMinor += acc.balanceMinor;
      }
    } else {
      liquidAssetsMinor += acc.balanceMinor;
    }
  }

  let loansBorrowedOutstandingMinor = 0;
  let moneyLentOutstandingMinor = 0;

  for (const loan of loans) {
    if (loan.isDeleted || loan.status === 'closed') continue;
    const insts = installmentsByLoan[loan.id] ?? [];
    const unpaidPrincipal =
      insts.length > 0
        ? insts.filter((i) => i.status !== 'paid').reduce((s, i) => s + i.principalMinor, 0)
        : loan.principalMinor;

    if (loan.direction === 'borrowed') {
      loansBorrowedOutstandingMinor += unpaidPrincipal;
    } else {
      moneyLentOutstandingMinor += unpaidPrincipal;
    }
  }

  const netWorthMinor =
    liquidAssetsMinor +
    moneyLentOutstandingMinor -
    loansBorrowedOutstandingMinor -
    creditCardDuesMinor;

  return {
    liquidAssetsMinor,
    moneyLentOutstandingMinor,
    loansBorrowedOutstandingMinor,
    creditCardDuesMinor,
    netWorthMinor,
  };
}

export interface CashFlowSummary {
  incomeMinor: number;
  spendingMinor: number;
  netSavingsMinor: number;
  excludedPrincipalMinor: number;
  excludedSettlementsMinor: number;
  contributingTransactions: Transaction[];
}

/**
 * Computes cash flow for a date range (YYYY-MM-DD).
 * Enforces PRD rules: principal repayments and settlements are excluded from spending.
 */
export function computeCashFlow(
  transactions: Transaction[],
  startDateISO: string,
  endDateISO: string
): CashFlowSummary {
  let incomeMinor = 0;
  let spendingMinor = 0;
  let excludedPrincipalMinor = 0;
  let excludedSettlementsMinor = 0;
  const contributingTransactions: Transaction[] = [];

  for (const tx of transactions) {
    if (tx.isDeleted) continue;
    const day = tx.dateISO.slice(0, 10);
    if (day < startDateISO || day > endDateISO) continue;

    contributingTransactions.push(tx);

    if (tx.type === 'income') {
      incomeMinor += tx.amountMinor;
    } else if (tx.type === 'emi_principal') {
      excludedPrincipalMinor += tx.amountMinor;
    } else if (tx.type === 'settlement') {
      excludedSettlementsMinor += tx.amountMinor;
    } else {
      spendingMinor += getSpendingImpactMinor(tx);
    }
  }

  return {
    incomeMinor,
    spendingMinor: Math.max(0, spendingMinor),
    netSavingsMinor: incomeMinor - Math.max(0, spendingMinor),
    excludedPrincipalMinor,
    excludedSettlementsMinor,
    contributingTransactions,
  };
}

export interface CategorySpendItem {
  categoryId: string;
  categoryName: string;
  categoryNameHi: string;
  emoji: string;
  color: string;
  amountMinor: number;
  percentage: number;
  transactions: Transaction[];
}

/**
 * Computes spending by category, respecting PRD Decision #4:
 * - 'my_share' mode adjusts group-linked expenses to the user's actual share
 * - 'cash_paid' mode uses the full cash paid by the user
 */
export function computeCategoryBreakdown(
  transactions: Transaction[],
  categories: Category[],
  groups: Group[],
  groupExpenses: GroupExpense[],
  startDateISO: string,
  endDateISO: string,
  groupMode: 'my_share' | 'cash_paid' = 'my_share'
): CategorySpendItem[] {
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const groupExpByTxId = new Map<string, GroupExpense>();
  for (const ge of groupExpenses) {
    if (!ge.isDeleted && ge.linkedTransactionId) {
      groupExpByTxId.set(ge.linkedTransactionId, ge);
    }
  }

  const selfMemberIds = new Set<string>();
  for (const g of groups) {
    for (const m of g.members) {
      if (m.isSelf) selfMemberIds.add(m.id);
    }
  }

  const totals = new Map<string, { amount: number; txs: Transaction[] }>();

  for (const tx of transactions) {
    if (tx.isDeleted) continue;
    const day = tx.dateISO.slice(0, 10);
    if (day < startDateISO || day > endDateISO) continue;

    let impact = getSpendingImpactMinor(tx);
    if (impact === 0) continue;

    if (groupMode === 'my_share' && tx.groupExpenseId) {
      const ge = groupExpenses.find((e) => e.id === tx.groupExpenseId) ?? groupExpByTxId.get(tx.id);
      if (ge) {
        const myShare = ge.shares
          .filter((s) => selfMemberIds.has(s.memberId))
          .reduce((acc, s) => acc + s.shareMinor, 0);
        impact = myShare;
      }
    }

    const cid = tx.categoryId ?? 'cat_other';
    const existing = totals.get(cid) ?? { amount: 0, txs: [] };
    existing.amount += impact;
    existing.txs.push(tx);
    totals.set(cid, existing);
  }

  const grandTotal = Array.from(totals.values()).reduce((s, v) => s + Math.max(0, v.amount), 0);

  return Array.from(totals.entries())
    .filter(([, v]) => v.amount > 0)
    .map(([cid, v]) => {
      const cat = catMap.get(cid);
      return {
        categoryId: cid,
        categoryName: cat?.name ?? 'Other',
        categoryNameHi: cat?.nameHi ?? 'अन्य',
        emoji: cat?.emoji ?? '📌',
        color: cat?.color ?? '#78716C',
        amountMinor: v.amount,
        percentage: grandTotal > 0 ? Math.round((v.amount / grandTotal) * 1000) / 10 : 0,
        transactions: v.txs,
      };
    })
    .sort((a, b) => b.amountMinor - a.amountMinor);
}

export interface BudgetStatus {
  budget: Budget;
  category?: Category;
  spentMinor: number;
  remainingMinor: number;
  percentUsed: number;
  isNearLimit: boolean;
  isOverLimit: boolean;
}

export function computeBudgetStatuses(
  budgets: Budget[],
  transactions: Transaction[],
  categories: Category[],
  monthPrefix: string // e.g. '2026-12'
): BudgetStatus[] {
  const catMap = new Map(categories.map((c) => [c.id, c]));
  return budgets
    .filter((b) => !b.isDeleted)
    .map((budget) => {
      const spentMinor = transactions
        .filter(
          (tx) =>
            !tx.isDeleted &&
            tx.categoryId === budget.categoryId &&
            tx.dateISO.startsWith(monthPrefix)
        )
        .reduce((sum, tx) => sum + getSpendingImpactMinor(tx), 0);

      const safeSpent = Math.max(0, spentMinor);
      const percentUsed =
        budget.limitMinor > 0 ? Math.round((safeSpent / budget.limitMinor) * 100) : 0;

      return {
        budget,
        category: catMap.get(budget.categoryId),
        spentMinor: safeSpent,
        remainingMinor: budget.limitMinor - safeSpent,
        percentUsed,
        isNearLimit: percentUsed >= budget.alertThresholdPct && percentUsed < 100,
        isOverLimit: safeSpent > budget.limitMinor,
      };
    });
}

export function advanceRecurrenceDate(dateISO: string, frequency: RecurrenceFrequency): string {
  const d = new Date(dateISO.slice(0, 10));
  switch (frequency) {
    case 'daily':
      d.setUTCDate(d.getUTCDate() + 1);
      break;
    case 'weekly':
      d.setUTCDate(d.getUTCDate() + 7);
      break;
    case 'monthly':
      d.setUTCMonth(d.getUTCMonth() + 1);
      break;
    case 'yearly':
      d.setUTCFullYear(d.getUTCFullYear() + 1);
      break;
  }
  return d.toISOString().slice(0, 10);
}

