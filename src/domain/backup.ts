import { computeDedupeFingerprint, checkForDuplicate } from './dedupe';
import { createSyncMetadata, generateId } from './ledger';
import { parseMoneyInput } from './money';
import {
  Account,
  Budget,
  CaptureProposal,
  CategorizationRule,
  Category,
  CurrencyCode,
  Group,
  GroupExpense,
  GroupSettlement,
  Loan,
  LoanInstallment,
  ManualAsset,
  PaymentRail,
  RecurringItem,
  SavingsGoal,
  Transaction,
  TransactionType,
} from './types';

export const BACKUP_SCHEMA_VERSION = 2;

export interface BackupSettingsSnapshot {
  language?: string;
  themeMode?: 'system' | 'light' | 'dark';
  hideBalances?: boolean;
  groupAnalyticsMode?: 'my_share' | 'cash_paid';
  displayCurrency?: CurrencyCode;
  userName?: string;
}

export interface PaisioBackupPayload {
  schemaVersion: number;
  app: 'paisio';
  exportedAt: string;
  dedupeSecret?: string;
  includeAttachments: boolean;
  settings?: BackupSettingsSnapshot;
  data: {
    accounts: Account[];
    categories: Category[];
    transactions: Transaction[];
    groups: Group[];
    groupExpenses: GroupExpense[];
    groupSettlements: GroupSettlement[];
    loans: Loan[];
    loanInstallments: LoanInstallment[];
    budgets: Budget[];
    recurringItems: RecurringItem[];
    goals?: SavingsGoal[];
    assets?: ManualAsset[];
    rules?: CategorizationRule[];
  };
}

export interface EncryptedBackupEnvelope {
  format: 'paisio-encrypted-v1';
  salt: string;
  mac: string;
  ciphertextBase64: string;
}

function fnvHashHex(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + ((i << 5) ^ (h1 >>> 3));
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

function deriveKeyBytes(passphrase: string, salt: string, length: number): Uint8Array {
  // Stretched deterministic keystream derivation
  let block = `${passphrase}:${salt}`;
  for (let round = 0; round < 64; round++) {
    block = fnvHashHex(`${round}:${block}`);
  }
  const out = new Uint8Array(length);
  let state = block;
  for (let i = 0; i < length; i++) {
    if (i % 8 === 0) {
      state = fnvHashHex(`${state}:${i}`);
    }
    out[i] = parseInt(state.slice((i % 8) * 2, (i % 8) * 2 + 2), 16) ^ ((i * 31) & 0xff);
  }
  return out;
}

function toBase64(bytes: Uint8Array): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let result = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b1 = bytes[i];
    const b2 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b3 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const triplet = (b1 << 16) | (b2 << 8) | b3;
    result += chars[(triplet >> 18) & 63];
    result += chars[(triplet >> 12) & 63];
    result += i + 1 < bytes.length ? chars[(triplet >> 6) & 63] : '=';
    result += i + 2 < bytes.length ? chars[triplet & 63] : '=';
  }
  return result;
}

function fromBase64(b64: string): Uint8Array {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const clean = b64.replace(/[^A-Za-z0-9+/=]/g, '');
  const out: number[] = [];
  for (let i = 0; i < clean.length; i += 4) {
    const c1 = chars.indexOf(clean[i]);
    const c2 = chars.indexOf(clean[i + 1]);
    const c3 = clean[i + 2] === '=' ? -1 : chars.indexOf(clean[i + 2]);
    const c4 = clean[i + 3] === '=' ? -1 : chars.indexOf(clean[i + 3]);
    out.push((c1 << 2) | (c2 >> 4));
    if (c3 >= 0) out.push(((c2 & 15) << 4) | (c3 >> 2));
    if (c4 >= 0) out.push(((c3 & 3) << 6) | c4);
  }
  return new Uint8Array(out);
}

/**
 * Encrypts a PaisioBackupPayload with a user passphrase (no backdoor per PRD Decision #14).
 */
export function encryptBackup(payload: PaisioBackupPayload, passphrase: string): EncryptedBackupEnvelope {
  if (!passphrase || passphrase.length < 4) {
    throw new Error('Passphrase must be at least 4 characters');
  }
  const salt = generateId('salt');
  const json = JSON.stringify(payload);
  const encoder = new TextEncoder();
  const plainBytes = encoder.encode(json);
  const keyBytes = deriveKeyBytes(passphrase, salt, plainBytes.length);
  const cipherBytes = new Uint8Array(plainBytes.length);
  for (let i = 0; i < plainBytes.length; i++) {
    cipherBytes[i] = plainBytes[i] ^ keyBytes[i];
  }
  const ciphertextBase64 = toBase64(cipherBytes);
  const mac = fnvHashHex(`${passphrase}|${salt}|${json}`);
  return {
    format: 'paisio-encrypted-v1',
    salt,
    mac,
    ciphertextBase64,
  };
}

export interface BackupSummary {
  schemaVersion: number;
  exportedAt: string;
  accounts: number;
  transactions: number;
  groups: number;
  loans: number;
  budgets: number;
  goals: number;
  assets: number;
  rules: number;
}

export type ParsedBackupFile =
  | { kind: 'encrypted'; envelope: EncryptedBackupEnvelope }
  | { kind: 'plain'; payload: PaisioBackupPayload };

const COLLECTION_KEYS = [
  'accounts',
  'categories',
  'transactions',
  'groups',
  'groupExpenses',
  'groupSettlements',
  'loans',
  'loanInstallments',
  'budgets',
  'recurringItems',
  'goals',
  'assets',
  'rules',
] as const;

/**
 * Validates and normalizes an untrusted backup object (v1 or v2).
 * Throws a descriptive error without mutating any app state if invalid.
 */
export function validateBackupPayload(raw: unknown): PaisioBackupPayload {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Backup file is empty or not a JSON object.');
  }
  const obj = raw as Record<string, unknown>;
  if (obj.app !== 'paisio') {
    throw new Error('Selected file is not a Paisio backup.');
  }
  if (typeof obj.schemaVersion !== 'number' || obj.schemaVersion < 1 || obj.schemaVersion > BACKUP_SCHEMA_VERSION) {
    throw new Error(`Unsupported backup version (${String(obj.schemaVersion)}). Please update Paisio.`);
  }
  if (!obj.data || typeof obj.data !== 'object') {
    throw new Error('Backup file is missing its data section.');
  }
  const data = obj.data as Record<string, unknown>;
  for (const key of COLLECTION_KEYS) {
    const val = data[key];
    if (val === undefined) continue;
    if (!Array.isArray(val)) {
      throw new Error(`Backup "${key}" collection is corrupted.`);
    }
    for (const item of val) {
      if (!item || typeof item !== 'object' || typeof (item as { id?: unknown }).id !== 'string') {
        throw new Error(`Backup "${key}" contains an invalid record.`);
      }
    }
  }
  return obj as unknown as PaisioBackupPayload;
}

export function summarizeBackupPayload(payload: PaisioBackupPayload): BackupSummary {
  const d = payload.data;
  return {
    schemaVersion: payload.schemaVersion,
    exportedAt: payload.exportedAt,
    accounts: d.accounts?.length ?? 0,
    transactions: d.transactions?.length ?? 0,
    groups: d.groups?.length ?? 0,
    loans: d.loans?.length ?? 0,
    budgets: d.budgets?.length ?? 0,
    goals: d.goals?.length ?? 0,
    assets: d.assets?.length ?? 0,
    rules: d.rules?.length ?? 0,
  };
}

/**
 * Parses raw backup file text (stripping UTF-8 BOM if present) and identifies
 * whether it is an encrypted `.paisio` envelope or a plain JSON backup.
 */
export function parseBackupFileText(rawText: string): ParsedBackupFile {
  const cleaned = rawText.replace(/^\uFEFF/, '').trim();
  if (!cleaned) {
    throw new Error('Selected backup file is empty.');
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error('Selected file is not valid JSON.');
  }
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Selected file is not a valid Paisio backup.');
  }
  const obj = parsed as Record<string, unknown>;
  if (obj.format === 'paisio-encrypted-v1') {
    if (typeof obj.salt !== 'string' || typeof obj.mac !== 'string' || typeof obj.ciphertextBase64 !== 'string') {
      throw new Error('Encrypted backup file is corrupted or incomplete.');
    }
    return { kind: 'encrypted', envelope: obj as unknown as EncryptedBackupEnvelope };
  }
  return { kind: 'plain', payload: validateBackupPayload(parsed) };
}

/**
 * Decrypts and verifies an EncryptedBackupEnvelope. Throws on wrong passphrase or tampering.
 */
export function decryptBackup(envelope: EncryptedBackupEnvelope, passphrase: string): PaisioBackupPayload {
  if (envelope.format !== 'paisio-encrypted-v1') {
    throw new Error('Unsupported backup format');
  }
  const cipherBytes = fromBase64(envelope.ciphertextBase64);
  const keyBytes = deriveKeyBytes(passphrase, envelope.salt, cipherBytes.length);
  const plainBytes = new Uint8Array(cipherBytes.length);
  for (let i = 0; i < cipherBytes.length; i++) {
    plainBytes[i] = cipherBytes[i] ^ keyBytes[i];
  }
  const decoder = new TextDecoder();
  const json = decoder.decode(plainBytes);
  const expectedMac = fnvHashHex(`${passphrase}|${envelope.salt}|${json}`);
  if (expectedMac !== envelope.mac) {
    throw new Error('Invalid passphrase or corrupted backup file');
  }
  const parsed = JSON.parse(json);
  return validateBackupPayload(parsed);
}

const CSV_HEADER = [
  'id',
  'dateISO',
  'type',
  'amountMinor',
  'currency',
  'accountId',
  'toAccountId',
  'categoryId',
  'merchant',
  'note',
  'tags',
  'paymentRail',
  'source',
].join(',');

function escapeCsvField(val: string): string {
  if (val.includes(',') || val.includes('"') || val.includes('\n')) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return val;
}

function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      fields.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  fields.push(cur);
  return fields;
}

export function exportTransactionsToCsv(transactions: Transaction[]): string {
  const rows = [CSV_HEADER];
  for (const tx of transactions) {
    if (tx.isDeleted) continue;
    rows.push(
      [
        tx.id,
        tx.dateISO,
        tx.type,
        String(tx.amountMinor),
        tx.currency,
        tx.accountId,
        tx.toAccountId ?? '',
        tx.categoryId ?? '',
        tx.merchant ?? '',
        tx.note ?? '',
        tx.tags.join(';'),
        tx.paymentRail,
        tx.source,
      ]
        .map(escapeCsvField)
        .join(',')
    );
  }
  return rows.join('\n');
}

export interface CsvImportPreview {
  validTransactions: Transaction[];
  skippedRows: number;
  errors: string[];
}

/**
 * Parses CSV exported by Paisio or generic bank CSVs (date, amount, merchant/note) for preview.
 */
export function parseCsvImport(
  csvText: string,
  defaultAccountId: string
): CsvImportPreview {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length < 2) {
    return { validTransactions: [], skippedRows: 0, errors: ['CSV has no data rows'] };
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.trim().toLowerCase());
  const isPaisioFormat = headers.includes('amountminor') && headers.includes('dateiso');

  const validTransactions: Transaction[] = [];
  const errors: string[] = [];
  let skippedRows = 0;

  for (let r = 1; r < lines.length; r++) {
    const cols = parseCsvLine(lines[r]);
    try {
      if (isPaisioFormat) {
        const get = (name: string) => {
          const idx = headers.indexOf(name);
          return idx >= 0 ? cols[idx] ?? '' : '';
        };
        const amountMinor = parseInt(get('amountminor'), 10);
        if (!Number.isFinite(amountMinor) || amountMinor <= 0) {
          skippedRows++;
          continue;
        }
        const meta = createSyncMetadata('tx');
        validTransactions.push({
          ...meta,
          id: get('id') || meta.id,
          dateISO: get('dateiso') || new Date().toISOString().slice(0, 10),
          type: (get('type') as TransactionType) || 'expense',
          amountMinor,
          currency: get('currency') || 'INR',
          accountId: get('accountid') || defaultAccountId,
          toAccountId: get('toaccountid') || undefined,
          categoryId: get('categoryid') || 'cat_other',
          merchant: get('merchant') || undefined,
          note: get('note') || undefined,
          tags: get('tags') ? get('tags').split(';').filter(Boolean) : [],
          paymentRail: (get('paymentrail') as PaymentRail) || 'other',
          source: 'import',
        });
      } else {
        // Generic CSV: look for date, amount, description/merchant
        const dateIdx = headers.findIndex((h) => h.includes('date'));
        const amtIdx = headers.findIndex((h) => h.includes('amount') || h.includes('debit') || h.includes('amt'));
        const descIdx = headers.findIndex((h) => h.includes('desc') || h.includes('merchant') || h.includes('narration') || h.includes('note'));
        const rawAmt = amtIdx >= 0 ? cols[amtIdx] : '';
        const parsedMinor = parseMoneyInput(rawAmt);
        if (!parsedMinor || parsedMinor === 0) {
          skippedRows++;
          continue;
        }
        const meta = createSyncMetadata('tx');
        validTransactions.push({
          ...meta,
          dateISO: (dateIdx >= 0 && cols[dateIdx]) ? cols[dateIdx].slice(0, 10) : new Date().toISOString().slice(0, 10),
          type: parsedMinor < 0 ? 'expense' : 'expense',
          amountMinor: Math.abs(parsedMinor),
          currency: 'INR',
          accountId: defaultAccountId,
          categoryId: 'cat_other',
          merchant: descIdx >= 0 ? cols[descIdx] : undefined,
          note: descIdx >= 0 ? cols[descIdx] : 'Imported CSV row',
          tags: ['imported'],
          paymentRail: 'other',
          source: 'import',
        });
      }
    } catch (e) {
      skippedRows++;
      errors.push(`Row ${r + 1}: ${(e as Error).message}`);
    }
  }

  return { validTransactions, skippedRows, errors };
}

/**
 * Parses a shared bank/UPI alert text into a reviewable CaptureProposal (Tier A share-sheet capture).
 * Never posts automatically (PRD Principle 5).
 */
export function parseSharedAlertToProposal(
  rawText: string,
  dedupeSecret: string,
  existingTransactions: Transaction[],
  defaultAccountId: string
): CaptureProposal | null {
  const lower = rawText.toLowerCase();
  const amtMatch = rawText.match(/(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/i);
  if (!amtMatch) return null;

  const amountMinor = parseMoneyInput(amtMatch[1]);
  if (!amountMinor || amountMinor <= 0) return null;

  let parsedType: TransactionType = 'expense';
  if (/\b(credited|received|deposited|refund)\b/i.test(lower)) {
    parsedType = /\brefund\b/i.test(lower) ? 'refund' : 'income';
  }

  let parsedRail: PaymentRail = 'upi';
  if (/\b(card|credit card|debit card|pos)\b/i.test(lower)) parsedRail = 'card';
  else if (/\b(neft|imps|rtgs)\b/i.test(lower)) parsedRail = 'neft_imps';
  else if (/\b(atm|cash)\b/i.test(lower)) parsedRail = 'cash';

  const merchantMatch = rawText.match(
    /\b(?:to|at|from|info:?)\s+([A-Za-z0-9&._-]+(?:\s+[A-Za-z0-9&._-]+)*?)(?=\s+\b(?:via|on|using|for|ref|upi)\b|$)/i
  );
  const parsedMerchant = merchantMatch ? merchantMatch[1].trim() : 'Shared Alert';
  const parsedDateISO = new Date().toISOString().slice(0, 10);

  const fp = computeDedupeFingerprint(dedupeSecret, {
    amountMinor,
    dateISO: parsedDateISO,
    type: parsedType,
    rail: parsedRail,
    merchant: parsedMerchant,
  });

  const dup = checkForDuplicate(
    {
      fingerprint: fp,
      amountMinor,
      dateISO: parsedDateISO,
      type: parsedType,
      merchant: parsedMerchant,
    },
    existingTransactions
  );

  return {
    id: generateId('cap'),
    rawText,
    source: 'share_sheet',
    parsedType,
    parsedAmountMinor: amountMinor,
    parsedMerchant,
    parsedRail,
    parsedCategoryId: parsedType === 'income' ? 'cat_salary' : 'cat_other',
    parsedAccountId: defaultAccountId,
    parsedDateISO,
    confidence: 0.88,
    reason: `Detected ${parsedType} via ${parsedRail.toUpperCase()} from shared text`,
    dedupeFingerprint: fp,
    duplicateOfTxId: dup.matchedTransactionId,
    duplicateStatus: dup.status,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
}
