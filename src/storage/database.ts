import * as SQLite from 'expo-sqlite';
import { Platform } from 'react-native';
import {
  Account,
  Budget,
  CaptureProposal,
  Category,
  Group,
  GroupExpense,
  GroupSettlement,
  Loan,
  LoanInstallment,
  ManualAsset,
  ParserPack,
  RecurringItem,
  SavingsGoal,
  CategorizationRule,
  Transaction,
} from '../domain/types';

let dbInstance: SQLite.SQLiteDatabase | null = null;
let dbInitPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (dbInstance) return dbInstance;
  if (!dbInitPromise) {
    dbInitPromise = (async () => {
      const db = await SQLite.openDatabaseAsync('paisio.db');
      await runMigrations(db);
      dbInstance = db;
      return db;
    })().catch((err) => {
      dbInitPromise = null;
      throw err;
    });
  }
  return dbInitPromise;
}

async function runMigrations(db: SQLite.SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      applied_at TEXT NOT NULL
    );
  `);

  const row = await db.getFirstAsync<{ version: number }>(
    'SELECT MAX(version) as version FROM schema_migrations'
  );
  const currentVersion = row?.version ?? 0;

  if (currentVersion < 1) {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS kv_entities (
        collection TEXT NOT NULL,
        id TEXT NOT NULL,
        payload TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        PRIMARY KEY (collection, id)
      );
      CREATE INDEX IF NOT EXISTS idx_kv_collection ON kv_entities(collection);

      CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      INSERT OR IGNORE INTO schema_migrations (version, applied_at) VALUES (1, '${new Date().toISOString()}');
    `);
  }
}

export type CollectionName =
  | 'accounts'
  | 'categories'
  | 'transactions'
  | 'groups'
  | 'groupExpenses'
  | 'groupSettlements'
  | 'loans'
  | 'loanInstallments'
  | 'budgets'
  | 'recurringItems'
  | 'captureProposals'
  | 'goals'
  | 'assets'
  | 'rules'
  | 'parserPacks';

const webMemory = new Map<string, string>();

function webGet(key: string): string | null {
  try {
    if (typeof localStorage !== 'undefined') return localStorage.getItem(key);
  } catch {
    // ignore
  }
  return webMemory.get(key) ?? null;
}

function webSet(key: string, val: string): void {
  webMemory.set(key, val);
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, val);
  } catch {
    // ignore
  }
}

export async function loadCollection<T>(collection: CollectionName): Promise<T[]> {
  if (Platform.OS === 'web') {
    const raw = webGet(`paisio_col_${collection}`);
    return raw ? (JSON.parse(raw) as T[]) : [];
  }
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ payload: string }>(
    'SELECT payload FROM kv_entities WHERE collection = ? ORDER BY updated_at DESC',
    [collection]
  );
  return rows.map((r) => JSON.parse(r.payload) as T);
}

export async function upsertEntity<T extends { id: string; updatedAt?: string }>(
  collection: CollectionName,
  entity: T
): Promise<void> {
  if (Platform.OS === 'web') {
    const items = await loadCollection<T>(collection);
    const next = [entity, ...items.filter((i) => i.id !== entity.id)];
    webSet(`paisio_col_${collection}`, JSON.stringify(next));
    return;
  }
  const db = await getDatabase();
  const updatedAt = entity.updatedAt ?? new Date().toISOString();
  await db.runAsync(
    `INSERT INTO kv_entities (collection, id, payload, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(collection, id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at`,
    [collection, entity.id, JSON.stringify(entity), updatedAt]
  );
}

export async function replaceCollection<T extends { id: string; updatedAt?: string }>(
  collection: CollectionName,
  items: T[]
): Promise<void> {
  const deduped = deduplicateById(items);
  if (Platform.OS === 'web') {
    webSet(`paisio_col_${collection}`, JSON.stringify(deduped));
    return;
  }
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM kv_entities WHERE collection = ?', [collection]);
    for (const item of deduped) {
      const updatedAt = item.updatedAt ?? new Date().toISOString();
      await db.runAsync(
        'INSERT OR REPLACE INTO kv_entities (collection, id, payload, updated_at) VALUES (?, ?, ?, ?)',
        [collection, item.id, JSON.stringify(item), updatedAt]
      );
    }
  });
}

function deduplicateById<T extends { id: string }>(items: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of items) {
    if (item && typeof item.id === 'string' && item.id.length > 0) {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values());
}

/**
 * Atomically replaces multiple collections in a single SQLite transaction.
 * Prevents concurrent `withTransactionAsync` errors and guarantees all-or-nothing
 * restore so existing user data is never left half-written on failure.
 */
export async function restoreCollectionsAtomic(
  collections: Partial<Record<CollectionName, Array<{ id: string; updatedAt?: string }>>>
): Promise<void> {
  const entries = Object.entries(collections) as Array<
    [CollectionName, Array<{ id: string; updatedAt?: string }> | undefined]
  >;

  if (Platform.OS === 'web') {
    for (const [collection, items] of entries) {
      if (!items) continue;
      webSet(`paisio_col_${collection}`, JSON.stringify(deduplicateById(items)));
    }
    return;
  }

  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    const fallbackNow = new Date().toISOString();
    for (const [collection, items] of entries) {
      if (!items) continue;
      const deduped = deduplicateById(items);
      await db.runAsync('DELETE FROM kv_entities WHERE collection = ?', [collection]);
      for (const item of deduped) {
        const updatedAt = item.updatedAt ?? fallbackNow;
        await db.runAsync(
          'INSERT OR REPLACE INTO kv_entities (collection, id, payload, updated_at) VALUES (?, ?, ?, ?)',
          [collection, item.id, JSON.stringify(item), updatedAt]
        );
      }
    }
  });
}

export async function deleteEntity(collection: CollectionName, id: string): Promise<void> {
  if (Platform.OS === 'web') {
    const items = await loadCollection<{ id: string }>(collection);
    webSet(`paisio_col_${collection}`, JSON.stringify(items.filter((i) => i.id !== id)));
    return;
  }
  const db = await getDatabase();
  await db.runAsync('DELETE FROM kv_entities WHERE collection = ? AND id = ?', [collection, id]);
}

export async function getSetting(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    return webGet(`paisio_set_${key}`);
  }
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_settings WHERE key = ?',
    [key]
  );
  return row?.value ?? null;
}

export async function setSetting(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    webSet(`paisio_set_${key}`, value);
    return;
  }
  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO app_settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    [key, value]
  );
}

export interface LoadedDatabaseState {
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
  captureProposals: CaptureProposal[];
  goals: SavingsGoal[];
  assets: ManualAsset[];
  rules: CategorizationRule[];
  parserPacks: ParserPack[];
}

export async function loadAllCollections(): Promise<LoadedDatabaseState> {
  const [
    accounts,
    categories,
    transactions,
    groups,
    groupExpenses,
    groupSettlements,
    loans,
    loanInstallments,
    budgets,
    recurringItems,
    captureProposals,
    goals,
    assets,
    rules,
    parserPacks,
  ] = await Promise.all([
    loadCollection<Account>('accounts'),
    loadCollection<Category>('categories'),
    loadCollection<Transaction>('transactions'),
    loadCollection<Group>('groups'),
    loadCollection<GroupExpense>('groupExpenses'),
    loadCollection<GroupSettlement>('groupSettlements'),
    loadCollection<Loan>('loans'),
    loadCollection<LoanInstallment>('loanInstallments'),
    loadCollection<Budget>('budgets'),
    loadCollection<RecurringItem>('recurringItems'),
    loadCollection<CaptureProposal>('captureProposals'),
    loadCollection<SavingsGoal>('goals'),
    loadCollection<ManualAsset>('assets'),
    loadCollection<CategorizationRule>('rules'),
    loadCollection<ParserPack>('parserPacks'),
  ]);

  return {
    accounts,
    categories,
    transactions,
    groups,
    groupExpenses,
    groupSettlements,
    loans,
    loanInstallments,
    budgets,
    recurringItems,
    captureProposals,
    goals,
    assets,
    rules,
    parserPacks,
  };
}

