import { parseMoneyInput } from './money';
import { PaymentRail, TransactionType } from './types';

export interface QuickAddResult {
  amountMinor: number | null;
  type: TransactionType;
  categoryId: string;
  paymentRail: PaymentRail;
  merchant?: string;
  note: string;
  tags: string[];
  splitWith: string[];
  counterparty?: string;
  dateISO: string;
  confidence: number;
  explanation: string;
}

const CATEGORY_KEYWORDS: Array<{ categoryId: string; words: string[] }> = [
  { categoryId: 'cat_food', words: ['chai', 'coffee', 'tea', 'lunch', 'dinner', 'breakfast', 'zomato', 'swiggy', 'food', 'pizza', 'biryani', 'cafe', 'snack'] },
  { categoryId: 'cat_groceries', words: ['milk', 'grocery', 'groceries', 'blinkit', 'zepto', 'bigbasket', 'dmart', 'sabzi', 'vegetables', 'fruits', 'kirana'] },
  { categoryId: 'cat_transport', words: ['uber', 'ola', 'rapido', 'auto', 'metro', 'petrol', 'diesel', 'fuel', 'cab', 'bus', 'train', 'parking', 'toll'] },
  { categoryId: 'cat_rent', words: ['rent', 'maintenance', 'society', 'flat', 'pg'] },
  { categoryId: 'cat_bills', words: ['electricity', 'bill', 'wifi', 'broadband', 'jio', 'airtel', 'recharge', 'gas', 'water', 'dth'] },
  { categoryId: 'cat_shopping', words: ['amazon', 'flipkart', 'myntra', 'shopping', 'clothes', 'shoes', 'mall'] },
  { categoryId: 'cat_health', words: ['medicine', 'pharmacy', 'doctor', 'hospital', 'apollo', '1mg', 'clinic', 'health'] },
  { categoryId: 'cat_entertainment', words: ['movie', 'netflix', 'spotify', 'bookmyshow', 'prime', 'game', 'concert'] },
  { categoryId: 'cat_travel', words: ['flight', 'hotel', 'trip', 'makemytrip', 'irctc', 'airbnb', 'travel'] },
  { categoryId: 'cat_salary', words: ['salary', 'payroll', 'stipend', 'bonus'] },
  { categoryId: 'cat_freelance', words: ['freelance', 'client', 'invoice', 'consulting'] },
  { categoryId: 'cat_loan', words: ['emi', 'loan', 'lent', 'borrowed', 'repay'] },
];

const RAIL_KEYWORDS: Array<{ rail: PaymentRail; words: string[] }> = [
  { rail: 'upi', words: ['upi', 'gpay', 'phonepe', 'paytm', 'bhim', 'cred'] },
  { rail: 'cash', words: ['cash', 'nagad'] },
  { rail: 'card', words: ['card', 'cc', 'credit', 'debit', 'visa', 'mastercard', 'rupay'] },
  { rail: 'netbanking', words: ['netbanking', 'hdfc', 'icici', 'sbi', 'axis', 'kotak'] },
  { rail: 'neft_imps', words: ['neft', 'imps', 'rtgs'] },
  { rail: 'wallet', words: ['wallet', 'amazonpay', 'fastag'] },
];

/**
 * Deterministic, on-device natural language quick-add parser.
 * Examples:
 * - "chai 25 cash"
 * - "uber 340 upi #travel"
 * - "salary 85000 hdfc"
 * - "dinner 1200 split with Rahul Priya"
 * - "refund 499 amazon"
 * - "lent 5000 to Amit"
 */
export function parseQuickAdd(input: string): QuickAddResult {
  const raw = input.trim();
  const lower = raw.toLowerCase();

  // Extract #tags
  const tags: string[] = [];
  const tagMatches = raw.match(/#([a-zA-Z0-9_-]+)/g);
  if (tagMatches) {
    for (const t of tagMatches) {
      tags.push(t.slice(1).toLowerCase());
    }
  }

  // Extract split participants: "split with Rahul Priya" or "split Rahul, Priya"
  const splitWith: string[] = [];
  const splitMatch = raw.match(/\bsplit(?:\s+with)?\s+([a-zA-Z,\s&]+?)(?=$|#|\d)/i);
  if (splitMatch) {
    const names = splitMatch[1]
      .split(/[,&]|\band\b|\s+/i)
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && !['upi', 'cash', 'card'].includes(s.toLowerCase()));
    splitWith.push(...names);
  }

  // Extract amount token (supports 25, 1,200, ₹500, 1.5k, 2L)
  let amountMinor: number | null = null;
  const tokens = raw.replace(/#([a-zA-Z0-9_-]+)/g, '').split(/\s+/);
  const nonAmountTokens: string[] = [];

  for (const tok of tokens) {
    const cleaned = tok.replace(/[₹$,]/g, '');
    if (amountMinor === null && /^\d+(?:\.\d+)?(?:k|l|lac|lakh|cr)?$/i.test(cleaned)) {
      const parsed = parseMoneyInput(cleaned);
      if (parsed !== null && parsed > 0) {
        amountMinor = parsed;
        continue;
      }
    }
    nonAmountTokens.push(tok);
  }

  // Detect transaction type
  let type: TransactionType = 'expense';
  let counterparty: string | undefined;
  const reasons: string[] = [];

  if (/\b(salary|received|income|credited|freelance|bonus|dividend|stipend)\b/i.test(lower)) {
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
  for (const { rail, words } of RAIL_KEYWORDS) {
    if (words.some((w) => new RegExp(`\\b${w}\\b`, 'i').test(lower))) {
      paymentRail = rail;
      reasons.push(`rail: ${rail}`);
      break;
    }
  }

  // Detect category
  let categoryId = type === 'income' ? 'cat_salary' : 'cat_other';
  for (const { categoryId: cid, words } of CATEGORY_KEYWORDS) {
    if (words.some((w) => new RegExp(`\\b${w}\\b`, 'i').test(lower))) {
      categoryId = cid;
      reasons.push(`category: ${cid}`);
      break;
    }
  }

  // Detect date (yesterday, today, tomorrow, next week, or YYYY-MM-DD)
  const now = new Date();
  let dateISO = now.toISOString().slice(0, 10);
  const isoMatch = raw.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (isoMatch) {
    dateISO = isoMatch[1];
  } else if (/\byesterday\b/i.test(lower)) {
    const d = new Date(now.getTime() - 86400000);
    dateISO = d.toISOString().slice(0, 10);
  } else if (/\btomorrow\b/i.test(lower)) {
    const d = new Date(now.getTime() + 86400000);
    dateISO = d.toISOString().slice(0, 10);
  } else if (/\bnext\s+week\b/i.test(lower)) {
    const d = new Date(now.getTime() + 7 * 86400000);
    dateISO = d.toISOString().slice(0, 10);
  }

  // Build merchant/note from remaining words (excluding rail/type/split/date noise)
  const noise = new Set(['upi', 'cash', 'card', 'split', 'with', 'to', 'from', 'for', 'gpay', 'phonepe', 'paytm', 'hdfc', 'icici', 'sbi', 'axis', 'yesterday', 'today', 'tomorrow', 'next', 'week']);
  const merchantWords = nonAmountTokens.filter(
    (w) => !noise.has(w.toLowerCase()) && !splitWith.includes(w) && !/^\d{4}-\d{2}-\d{2}$/.test(w)
  );
  const merchant = merchantWords.length > 0 ? merchantWords.slice(0, 3).join(' ') : undefined;

  const confidence = amountMinor !== null ? (reasons.length > 0 ? 0.92 : 0.78) : 0.3;

  return {
    amountMinor,
    type,
    categoryId,
    paymentRail,
    merchant,
    note: raw,
    tags,
    splitWith,
    counterparty,
    dateISO,
    confidence,
    explanation: reasons.length > 0 ? reasons.join(' · ') : 'Default expense rule',
  };
}

