import { parseMoneyInput } from './money';
import { Account, Category, PaymentRail, TransactionType } from './types';

export interface QuickAddContext {
  accounts?: Pick<Account, 'id' | 'name' | 'type' | 'isArchived'>[];
  categories?: Pick<Category, 'id' | 'name' | 'kind'>[];
}

export interface QuickAddResult {
  amountMinor: number | null;
  type: TransactionType;
  categoryId: string;
  paymentRail: PaymentRail;
  accountId?: string;
  toAccountId?: string;
  merchant?: string;
  note: string;
  tags: string[];
  splitWith: string[];
  counterparty?: string;
  dateISO: string;
  confidence: number;
  explanation: string;
  isValid: boolean;
  issues: string[];
}

const CATEGORY_KEYWORDS: Array<{ categoryId: string; words: string[] }> = [
  {
    categoryId: 'cat_food',
    words: [
      'chai', 'coffee', 'tea', 'lunch', 'dinner', 'breakfast', 'zomato', 'swiggy',
      'food', 'pizza', 'biryani', 'cafe', 'snack', 'burger', 'meal', 'restaurant', 'dine',
    ],
  },
  {
    categoryId: 'cat_groceries',
    words: [
      'milk', 'grocery', 'groceries', 'blinkit', 'zepto', 'instamart', 'bigbasket',
      'dmart', 'sabzi', 'vegetables', 'fruits', 'kirana', 'bread', 'eggs',
    ],
  },
  {
    categoryId: 'cat_transport',
    words: [
      'uber', 'ola', 'rapido', 'auto', 'metro', 'petrol', 'diesel', 'fuel',
      'cab', 'bus', 'train', 'parking', 'toll', 'fastag', 'bike',
    ],
  },
  { categoryId: 'cat_rent', words: ['rent', 'maintenance', 'society', 'flat', 'pg', 'hostel'] },
  {
    categoryId: 'cat_bills',
    words: [
      'electricity', 'bill', 'wifi', 'broadband', 'jio', 'airtel', 'vi',
      'recharge', 'gas', 'water', 'dth', 'postpaid', 'prepaid',
    ],
  },
  {
    categoryId: 'cat_shopping',
    words: ['amazon', 'flipkart', 'myntra', 'ajio', 'shopping', 'clothes', 'shoes', 'mall', 'nykaa'],
  },
  {
    categoryId: 'cat_health',
    words: ['medicine', 'pharmacy', 'doctor', 'hospital', 'apollo', '1mg', 'clinic', 'health', 'gym', 'dentist'],
  },
  {
    categoryId: 'cat_entertainment',
    words: ['movie', 'netflix', 'spotify', 'bookmyshow', 'prime', 'hotstar', 'game', 'concert', 'youtube'],
  },
  {
    categoryId: 'cat_travel',
    words: ['flight', 'hotel', 'trip', 'makemytrip', 'irctc', 'airbnb', 'travel', 'indigo', 'vistara'],
  },
  {
    categoryId: 'cat_education',
    words: ['course', 'book', 'books', 'tuition', 'udemy', 'coursera', 'exam', 'fees', 'school', 'college'],
  },
  {
    categoryId: 'cat_family',
    words: ['gift', 'birthday', 'anniversary', 'family', 'parents', 'mom', 'dad', 'donation', 'charity'],
  },
  { categoryId: 'cat_salary', words: ['salary', 'payroll', 'stipend', 'bonus'] },
  { categoryId: 'cat_freelance', words: ['freelance', 'client', 'invoice', 'consulting', 'payout'] },
  { categoryId: 'cat_interest_in', words: ['interest', 'dividend', 'fd', 'rd'] },
  { categoryId: 'cat_loan', words: ['emi', 'loan', 'lent', 'borrowed', 'repay'] },
];

const RAIL_KEYWORDS: Array<{ rail: PaymentRail; words: string[] }> = [
  { rail: 'upi', words: ['upi', 'gpay', 'phonepe', 'paytm', 'bhim', 'cred'] },
  { rail: 'cash', words: ['cash', 'nagad'] },
  { rail: 'card', words: ['card', 'cc', 'credit', 'debit', 'visa', 'mastercard', 'rupay'] },
  { rail: 'netbanking', words: ['netbanking', 'hdfc', 'icici', 'sbi', 'axis', 'kotak', 'bank'] },
  { rail: 'neft_imps', words: ['neft', 'imps', 'rtgs'] },
  { rail: 'wallet', words: ['wallet', 'amazonpay'] },
];

const NOISE_WORDS = new Set([
  'upi', 'cash', 'card', 'cc', 'credit', 'debit', 'netbanking', 'neft', 'imps', 'rtgs', 'wallet',
  'split', 'with', 'to', 'from', 'for', 'at', 'on', 'via', 'by', 'and',
  'gpay', 'phonepe', 'paytm', 'bhim', 'cred', 'hdfc', 'icici', 'sbi', 'axis', 'kotak',
  'yesterday', 'today', 'tomorrow', 'next', 'last', 'week',
  'rs', 'rs.', 'inr', 'paid', 'spent', 'bought', 'received', 'credited', 'sent',
]);

function evaluateSimpleMath(expr: string): number | null {
  if (!/^\d+(?:\.\d+)?(?:[+\-*/]\d+(?:\.\d+)?)+$/.test(expr)) return null;
  const parts = expr.split(/([+\-*/])/);
  const nums: number[] = [];
  const ops: string[] = [];
  for (let i = 0; i < parts.length; i++) {
    if (i % 2 === 0) {
      const n = Number(parts[i]);
      if (!Number.isFinite(n)) return null;
      nums.push(n);
    } else {
      ops.push(parts[i]);
    }
  }
  // Pass 1: * and /
  const reducedNums: number[] = [nums[0]];
  const reducedOps: string[] = [];
  for (let i = 0; i < ops.length; i++) {
    const op = ops[i];
    const next = nums[i + 1];
    if (op === '*' || op === '/') {
      if (op === '/' && next === 0) return null;
      const prev = reducedNums.pop()!;
      reducedNums.push(op === '*' ? prev * next : prev / next);
    } else {
      reducedOps.push(op);
      reducedNums.push(next);
    }
  }
  // Pass 2: + and -
  let total = reducedNums[0];
  for (let i = 0; i < reducedOps.length; i++) {
    total = reducedOps[i] === '+' ? total + reducedNums[i + 1] : total - reducedNums[i + 1];
  }
  if (!Number.isFinite(total)) return null;
  return Math.round(total * 100);
}

function isValidCalendarDate(iso: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const d = new Date(Date.UTC(year, month - 1, day));
  return (
    d.getUTCFullYear() === year &&
    d.getUTCMonth() === month - 1 &&
    d.getUTCDate() === day
  );
}

function railForAccountType(type: Account['type']): PaymentRail {
  switch (type) {
    case 'cash':
      return 'cash';
    case 'upi_wallet':
      return 'upi';
    case 'credit_card':
      return 'card';
    case 'bank':
    case 'savings':
      return 'netbanking';
  }
}

function defaultAccountForRail(
  accounts: Pick<Account, 'id' | 'name' | 'type' | 'isArchived'>[],
  rail: PaymentRail
): string | undefined {
  const active = accounts.filter((a) => !a.isArchived);
  if (active.length === 0) return undefined;
  const preferredTypes: Record<PaymentRail, Account['type'][]> = {
    cash: ['cash'],
    upi: ['upi_wallet', 'bank', 'savings'],
    card: ['credit_card', 'bank'],
    netbanking: ['bank', 'savings'],
    neft_imps: ['bank', 'savings'],
    wallet: ['upi_wallet', 'cash'],
    other: ['bank', 'upi_wallet', 'cash'],
  };
  for (const t of preferredTypes[rail]) {
    const found = active.find((a) => a.type === t);
    if (found) return found.id;
  }
  return active[0].id;
}

/**
 * Deterministic, on-device natural language quick-add parser with validation.
 * Examples:
 * - "chai 25 cash"
 * - "uber 340 upi #travel"
 * - "salary 85000 hdfc"
 * - "dinner 1200 split with Rahul Priya"
 * - "refund 499 amazon"
 * - "transfer 2000 hdfc to cash"
 * - "lent 5000 to Amit"
 */
export function parseQuickAdd(input: string, context?: QuickAddContext): QuickAddResult {
  const raw = input.trim();
  const lower = raw.toLowerCase();
  const issues: string[] = [];

  // Extract #tags
  const tags: string[] = [];
  const tagMatches = raw.match(/#([a-zA-Z0-9_-]+)/g);
  if (tagMatches) {
    for (const t of tagMatches) {
      const tag = t.slice(1).toLowerCase();
      if (!tags.includes(tag)) tags.push(tag);
    }
  }

  // Extract split participants: "split with Rahul Priya" or "split Rahul, Priya"
  const splitWith: string[] = [];
  const hasSplitKeyword = /\bsplit\b/i.test(raw);
  const splitMatch = raw.match(/\bsplit(?:\s+with)?\s+([a-zA-Z,\s&]+?)(?=$|#|\d)/i);
  if (splitMatch) {
    const names = splitMatch[1]
      .split(/[,&]|\band\b|\s+/i)
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && !NOISE_WORDS.has(s.toLowerCase()));
    splitWith.push(...names);
  }
  if (hasSplitKeyword && splitWith.length === 0) {
    issues.push("Add names after 'split with' (e.g. split with Rahul Priya)");
  }

  // Extract amount token (supports 25, 1,200, ₹500, rs250, 250/-, 1.5k, 2L)
  let amountMinor: number | null = null;
  let sawNegativeOrZero = false;
  const tokens = raw.replace(/#([a-zA-Z0-9_-]+)/g, '').split(/\s+/).filter(Boolean);
  const nonAmountTokens: string[] = [];

  for (const tok of tokens) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(tok)) {
      nonAmountTokens.push(tok);
      continue;
    }
    const cleaned = tok
      .replace(/^(?:rs\.?|inr)/i, '')
      .replace(/\/-$/, '')
      .replace(/[₹$,]/g, '');

    if (/^-\d+(?:\.\d+)?(?:k|l|lac|lakh|cr)?$/i.test(cleaned)) {
      sawNegativeOrZero = true;
      continue;
    }

    if (amountMinor === null && /^\d+(?:\.\d+)?(?:[+\-*/]\d+(?:\.\d+)?)+$/.test(cleaned)) {
      const mathMinor = evaluateSimpleMath(cleaned);
      if (mathMinor !== null && mathMinor > 0) {
        if (mathMinor > 1e12) {
          issues.push('Amount is too large');
        } else {
          amountMinor = mathMinor;
        }
        continue;
      } else if (mathMinor !== null && mathMinor <= 0) {
        sawNegativeOrZero = true;
        continue;
      }
    }

    if (amountMinor === null && /^\d+(?:\.\d+)?(?:k|l|lac|lakh|cr)?$/i.test(cleaned)) {
      const parsed = parseMoneyInput(cleaned);
      if (parsed !== null && parsed > 0) {
        if (parsed > 1e12) {
          issues.push('Amount is too large');
        } else {
          amountMinor = parsed;
        }
        continue;
      } else if (parsed === 0) {
        sawNegativeOrZero = true;
        continue;
      }
    }
    nonAmountTokens.push(tok);
  }

  if (sawNegativeOrZero && amountMinor === null) {
    issues.push('Amount must be greater than 0');
  } else if (amountMinor === null && issues.length === 0) {
    issues.push('Add an amount (e.g. 250 or 1.5k)');
  }

  // Detect transaction type
  let type: TransactionType = 'expense';
  let counterparty: string | undefined;
  const reasons: string[] = [];

  if (/\b(salary|received|income|credited|freelance|bonus|dividend|stipend|interest)\b/i.test(lower)) {
    type = 'income';
    reasons.push('income keyword');
  } else if (/\b(refund|cashback|returned|reversed)\b/i.test(lower)) {
    type = 'refund';
    reasons.push('refund keyword');
  } else if (/\b(transfer|moved|self)\b/i.test(lower)) {
    type = 'transfer';
    reasons.push('transfer keyword');
  } else if (/\b(lent|loaned)\b/i.test(lower)) {
    type = 'loan_disbursement';
    const toMatch = raw.match(/\b(?:to|for)\s+([A-Z][a-zA-Z]+)/);
    if (toMatch) counterparty = toMatch[1];
    reasons.push('lending keyword');
  }

  // Detect payment rail
  let paymentRail: PaymentRail = 'upi';
  let explicitRail = false;
  for (const { rail, words } of RAIL_KEYWORDS) {
    if (words.some((w) => new RegExp(`\\b${w}\\b`, 'i').test(lower))) {
      paymentRail = rail;
      explicitRail = true;
      reasons.push(`rail: ${rail}`);
      break;
    }
  }

  // Match active accounts from context
  const activeAccounts = (context?.accounts ?? []).filter((a) => !a.isArchived);
  let accountId: string | undefined;
  let toAccountId: string | undefined;

  if (activeAccounts.length > 0) {
    // Match account by name tokens
    const matchedAccounts = activeAccounts.filter((acc) => {
      const nameParts = acc.name
        .toLowerCase()
        .split(/\s+/)
        .filter((p) => p.length >= 2);
      return nameParts.some((part) => new RegExp(`\\b${part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(lower));
    });

    if (type === 'transfer' && matchedAccounts.length >= 2) {
      accountId = matchedAccounts[0].id;
      toAccountId = matchedAccounts[1].id;
    } else if (matchedAccounts.length >= 1) {
      accountId = matchedAccounts[0].id;
      if (!explicitRail) {
        paymentRail = railForAccountType(matchedAccounts[0].type);
      }
    } else {
      accountId = defaultAccountForRail(activeAccounts, paymentRail);
    }

    if (type === 'transfer') {
      if (!toAccountId) {
        toAccountId = activeAccounts.find((a) => a.id !== accountId)?.id;
      }
      if (!toAccountId || toAccountId === accountId) {
        issues.push('Transfer needs at least two active accounts');
      }
    }
  } else if (context?.accounts) {
    issues.push('Create an account first to record transactions');
  }

  // Detect category
  let categoryId = type === 'income' ? 'cat_salary' : 'cat_other';
  let matchedCategory = false;
  for (const { categoryId: cid, words } of CATEGORY_KEYWORDS) {
    if (words.some((w) => new RegExp(`\\b${w}\\b`, 'i').test(lower))) {
      categoryId = cid;
      matchedCategory = true;
      reasons.push(`category: ${cid}`);
      break;
    }
  }

  if (!matchedCategory && context?.categories) {
    const custom = context.categories.find((c) => {
      if (type === 'income' && c.kind === 'expense') return false;
      if (type !== 'income' && c.kind === 'income') return false;
      const parts = c.name.toLowerCase().split(/\s+/).filter((p) => p.length >= 3);
      return parts.some((part) => new RegExp(`\\b${part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(lower));
    });
    if (custom) {
      categoryId = custom.id;
      reasons.push(`category: ${custom.name}`);
    }
  }

  // Detect and validate date
  const now = new Date();
  let dateISO = now.toISOString().slice(0, 10);
  const isoMatch = raw.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (isoMatch) {
    if (isValidCalendarDate(isoMatch[1])) {
      dateISO = isoMatch[1];
    } else {
      issues.push('Invalid date — use a real YYYY-MM-DD date');
    }
  } else if (/\byesterday\b/i.test(lower)) {
    const d = new Date(now.getTime() - 86400000);
    dateISO = d.toISOString().slice(0, 10);
  } else if (/\btomorrow\b/i.test(lower)) {
    const d = new Date(now.getTime() + 86400000);
    dateISO = d.toISOString().slice(0, 10);
  } else if (/\bnext\s+week\b/i.test(lower)) {
    const d = new Date(now.getTime() + 7 * 86400000);
    dateISO = d.toISOString().slice(0, 10);
  } else if (/\blast\s+week\b/i.test(lower)) {
    const d = new Date(now.getTime() - 7 * 86400000);
    dateISO = d.toISOString().slice(0, 10);
  }

  // Build merchant/note from remaining words (excluding rail/type/split/date noise)
  const splitLower = new Set(splitWith.map((s) => s.toLowerCase()));
  const merchantWords = nonAmountTokens
    .map((w) => w.replace(/[,]+$/g, ''))
    .filter(
      (w) =>
        w.length > 0 &&
        !NOISE_WORDS.has(w.toLowerCase()) &&
        !splitLower.has(w.toLowerCase()) &&
        !/^\d{4}-\d{2}-\d{2}$/.test(w)
    );
  const merchant = merchantWords.length > 0 ? merchantWords.slice(0, 3).join(' ') : undefined;

  const isValid = amountMinor !== null && amountMinor > 0 && issues.length === 0;
  const confidence = isValid ? (reasons.length > 0 ? 0.92 : 0.78) : 0.3;

  return {
    amountMinor,
    type,
    categoryId,
    paymentRail,
    accountId,
    toAccountId,
    merchant,
    note: raw,
    tags,
    splitWith,
    counterparty,
    dateISO,
    confidence,
    explanation: reasons.length > 0 ? reasons.join(' · ') : 'Default expense rule',
    isValid,
    issues,
  };
}
