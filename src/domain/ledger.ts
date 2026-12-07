import {
  Account,
  Category,
  SyncMetadata,
  Transaction,
  TransactionType,
} from './types';

let idCounter = 0;

/**
 * Generates a unique ID safe for both JS/Jest and React Native.
 */
export function generateId(prefix = 'id'): string {
  idCounter = (idCounter + 1) % 100000;
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${ts}_${idCounter.toString(36)}_${rand}`;
}

export function createSyncMetadata(idPrefix: string, deviceId = 'local-device'): SyncMetadata {
  const now = new Date().toISOString();
  return {
    id: generateId(idPrefix),
    createdAt: now,
    updatedAt: now,
    deviceId,
    hlcTimestamp: `${Date.now()}:0:${deviceId}`,
    isDeleted: false,
  };
}

export function touchSyncMetadata<T extends SyncMetadata>(entity: T, deviceId = entity.deviceId): T {
  const now = new Date().toISOString();
  return {
    ...entity,
    updatedAt: now,
    hlcTimestamp: `${Date.now()}:1:${deviceId}`,
  };
}

/**
 * Default system categories (English + Hindi) covering everyday Indian personal finance.
 */
export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'cat_food', name: 'Food & Dining', nameHi: 'भोजन और डाइनिंग', emoji: '🍽️', color: '#F97316', kind: 'expense', isSystem: true },
  { id: 'cat_groceries', name: 'Groceries', nameHi: 'किराना', emoji: '🛒', color: '#10B981', kind: 'expense', isSystem: true },
  { id: 'cat_transport', name: 'Transport & Fuel', nameHi: 'यातायात और ईंधन', emoji: '🚕', color: '#3B82F6', kind: 'expense', isSystem: true },
  { id: 'cat_rent', name: 'Rent & Housing', nameHi: 'किराया और आवास', emoji: '🏠', color: '#8B5CF6', kind: 'expense', isSystem: true },
  { id: 'cat_bills', name: 'Bills & Utilities', nameHi: 'बिल और उपयोगिताएँ', emoji: '⚡', color: '#EAB308', kind: 'expense', isSystem: true },
  { id: 'cat_shopping', name: 'Shopping', nameHi: 'खरीदारी', emoji: '🛍️', color: '#EC4899', kind: 'expense', isSystem: true },
  { id: 'cat_health', name: 'Health & Medical', nameHi: 'स्वास्थ्य', emoji: '💊', color: '#EF4444', kind: 'expense', isSystem: true },
  { id: 'cat_entertainment', name: 'Entertainment', nameHi: 'मनोरंजन', emoji: '🎬', color: '#6366F1', kind: 'expense', isSystem: true },
  { id: 'cat_travel', name: 'Travel', nameHi: 'यात्रा', emoji: '✈️', color: '#0EA5E9', kind: 'expense', isSystem: true },
  { id: 'cat_education', name: 'Education', nameHi: 'शिक्षा', emoji: '📚', color: '#14B8A6', kind: 'expense', isSystem: true },
  { id: 'cat_family', name: 'Family & Gifts', nameHi: 'परिवार और उपहार', emoji: '🎁', color: '#F43F5E', kind: 'expense', isSystem: true },
  { id: 'cat_salary', name: 'Salary & Income', nameHi: 'वेतन और आय', emoji: '💼', color: '#059669', kind: 'income', isSystem: true },
  { id: 'cat_freelance', name: 'Business & Freelance', nameHi: 'व्यवसाय', emoji: '💻', color: '#0D9488', kind: 'income', isSystem: true },
  { id: 'cat_interest_in', name: 'Interest & Dividends', nameHi: 'ब्याज और लाभांश', emoji: '📈', color: '#16A34A', kind: 'income', isSystem: true },
  { id: 'cat_loan', name: 'Loan & EMI', nameHi: 'ऋण और ईएमआई', emoji: '🏦', color: '#64748B', kind: 'both', isSystem: true },
  { id: 'cat_other', name: 'Other', nameHi: 'अन्य', emoji: '📌', color: '#78716C', kind: 'both', isSystem: true },
];

/**
 * PRD Accounting Rule:
 * - Principal repayments ('emi_principal') are NEVER counted as spending.
 * - Group settlements ('settlement') are NEVER counted as purchases or income.
 * - Transfers ('transfer') net to zero across accounts.
 * - Refunds ('refund') reduce net spending.
 */
export function isSpendingTransaction(type: TransactionType): boolean {
  return type === 'expense' || type === 'emi_interest';
}

export function isIncomeTransaction(type: TransactionType): boolean {
  return type === 'income';
}

export function getSpendingImpactMinor(tx: Pick<Transaction, 'type' | 'amountMinor'>): number {
  if (tx.type === 'expense' || tx.type === 'emi_interest') return tx.amountMinor;
  if (tx.type === 'refund') return -tx.amountMinor;
  return 0;
}

/**
 * Computes account balance deltas for a transaction.
 * Returns a map of accountId -> deltaMinor.
 */
export function computeAccountDeltas(tx: Pick<Transaction, 'type' | 'amountMinor' | 'accountId' | 'toAccountId'>): Record<string, number> {
  const deltas: Record<string, number> = {};
  const add = (accId: string | undefined, delta: number) => {
    if (!accId || delta === 0) return;
    deltas[accId] = (deltas[accId] ?? 0) + delta;
  };

  switch (tx.type) {
    case 'expense':
    case 'emi_principal':
    case 'emi_interest':
      add(tx.accountId, -tx.amountMinor);
      break;
    case 'income':
    case 'refund':
      add(tx.accountId, tx.amountMinor);
      break;
    case 'transfer':
    case 'settlement':
      // If toAccountId is provided, it's an internal transfer or receiving settlement
      if (tx.toAccountId) {
        add(tx.accountId, -tx.amountMinor);
        add(tx.toAccountId, tx.amountMinor);
      } else {
        // Outgoing settlement to another person
        add(tx.accountId, -tx.amountMinor);
      }
      break;
    case 'loan_disbursement':
      // If borrowed -> money enters account (+); if lent -> money leaves account (-).
      // Sign is encoded via toAccountId presence or handled by caller; default outgoing if no toAccountId.
      add(tx.accountId, tx.toAccountId ? tx.amountMinor : -tx.amountMinor);
      break;
    case 'adjustment':
      add(tx.accountId, tx.amountMinor);
      break;
  }

  return deltas;
}

/**
 * Recomputes account balances from initial balances + transaction list, or applies a single transaction delta.
 */
export function applyTransactionToAccounts(
  accounts: Account[],
  tx: Transaction,
  reverse = false
): Account[] {
  const deltas = computeAccountDeltas(tx);
  const sign = reverse ? -1 : 1;
  return accounts.map((acc) => {
    const delta = deltas[acc.id];
    if (!delta) return acc;
    return {
      ...acc,
      balanceMinor: acc.balanceMinor + delta * sign,
    };
  });
}

export interface TransactionFilter {
  query?: string;
  type?: TransactionType | 'all';
  accountId?: string;
  categoryId?: string;
  tag?: string;
  startDateISO?: string;
  endDateISO?: string;
}

export function filterTransactions(transactions: Transaction[], filter: TransactionFilter): Transaction[] {
  const q = filter.query?.trim().toLowerCase() ?? '';
  return transactions.filter((tx) => {
    if (tx.isDeleted) return false;
    if (filter.type && filter.type !== 'all' && tx.type !== filter.type) return false;
    if (filter.accountId && tx.accountId !== filter.accountId && tx.toAccountId !== filter.accountId) {
      return false;
    }
    if (filter.categoryId && tx.categoryId !== filter.categoryId) return false;
    if (filter.tag && !tx.tags.includes(filter.tag)) return false;
    if (filter.startDateISO && tx.dateISO < filter.startDateISO) return false;
    if (filter.endDateISO && tx.dateISO > filter.endDateISO) return false;
    if (q) {
      const hay = [tx.merchant, tx.note, ...tx.tags].filter(Boolean).join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

