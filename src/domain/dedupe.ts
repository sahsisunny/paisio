import { PaymentRail, Transaction, TransactionType } from './types';

/**
 * Pure JS FNV-1a + salted mixing hash so fingerprinting works identically
 * in React Native, Jest, and after backup restore (using the backed-up dedupeSecret).
 */
export function computeDedupeFingerprint(
  secret: string,
  params: {
    amountMinor: number;
    dateISO: string;
    type: TransactionType;
    rail: PaymentRail;
    merchant?: string;
  }
): string {
  const day = params.dateISO.slice(0, 10);
  const normMerchant = (params.merchant ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
  const payload = `${secret}|${params.type}|${params.amountMinor}|${day}|${params.rail}|${normMerchant}`;

  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < payload.length; i++) {
    const ch = payload.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + ((i << 5) ^ (h1 >>> 3));
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `fp_${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export interface DuplicateCheckResult {
  status: 'unique' | 'exact_duplicate' | 'ambiguous_match';
  matchedTransactionId?: string;
  reason?: string;
}

/**
 * Checks a candidate entry against existing ledger transactions.
 * - Exact fingerprint match -> 'exact_duplicate'
 * - Same amount + within 2 days -> 'ambiguous_match' for user review
 */
export function checkForDuplicate(
  candidate: {
    fingerprint: string;
    amountMinor: number;
    dateISO: string;
    type: TransactionType;
    merchant?: string;
  },
  existingTransactions: Transaction[]
): DuplicateCheckResult {
  const candidateTime = new Date(candidate.dateISO.slice(0, 10)).getTime();

  for (const tx of existingTransactions) {
    if (tx.isDeleted) continue;
    if (tx.dedupeFingerprint && tx.dedupeFingerprint === candidate.fingerprint) {
      return {
        status: 'exact_duplicate',
        matchedTransactionId: tx.id,
        reason: 'Exact fingerprint match (same amount, day, rail, and merchant)',
      };
    }
  }

  for (const tx of existingTransactions) {
    if (tx.isDeleted) continue;
    if (tx.amountMinor !== candidate.amountMinor || tx.type !== candidate.type) continue;
    const txTime = new Date(tx.dateISO.slice(0, 10)).getTime();
    const diffDays = Math.abs(candidateTime - txTime) / (1000 * 60 * 60 * 24);
    if (diffDays <= 2) {
      return {
        status: 'ambiguous_match',
        matchedTransactionId: tx.id,
        reason: `Same amount within ${Math.round(diffDays)} day(s) of "${tx.merchant ?? tx.note ?? 'entry'}"`,
      };
    }
  }

  return { status: 'unique' };
}

