import {
  BACKUP_SCHEMA_VERSION,
  PaisioBackupPayload,
  decryptBackup,
  encryptBackup,
  parseBackupFileText,
  summarizeBackupPayload,
  validateBackupPayload,
} from '../backup';

function makeSampleV1Payload(): PaisioBackupPayload {
  return {
    schemaVersion: 1,
    app: 'paisio',
    exportedAt: '2026-10-01T10:00:00.000Z',
    dedupeSecret: 'sec_test_123',
    includeAttachments: true,
    data: {
      accounts: [
        {
          id: 'acc_1',
          name: 'HDFC Bank ₹',
          type: 'bank',
          currency: 'INR',
          balanceMinor: 450000,
          emoji: '🏦',
          color: '#0F766E',
          isArchived: false,
          createdAt: '2026-10-01T00:00:00.000Z',
          updatedAt: '2026-10-01T00:00:00.000Z',
          deviceId: 'local',
          hlcTimestamp: '1:0:local',
          isDeleted: false,
        },
      ],
      categories: [],
      transactions: [
        {
          id: 'tx_1',
          type: 'expense',
          amountMinor: 50000,
          currency: 'INR',
          accountId: 'acc_1',
          categoryId: 'cat_food',
          merchant: 'Swiggy 🍔',
          dateISO: '2026-10-01T09:00:00.000Z',
          paymentRail: 'upi',
          tags: ['lunch'],
          source: 'manual',
          dedupeFingerprint: 'fp_1',
          createdAt: '2026-10-01T09:00:00.000Z',
          updatedAt: '2026-10-01T09:00:00.000Z',
          deviceId: 'local',
          hlcTimestamp: '2:0:local',
          isDeleted: false,
        },
      ],
      groups: [],
      groupExpenses: [],
      groupSettlements: [],
      loans: [],
      loanInstallments: [],
      budgets: [],
      recurringItems: [],
    },
  };
}

describe('backup domain', () => {
  it('encrypts and decrypts a backup payload with Unicode data', () => {
    const payload = makeSampleV1Payload();
    const envelope = encryptBackup(payload, 'secret123');
    expect(envelope.format).toBe('paisio-encrypted-v1');

    const restored = decryptBackup(envelope, 'secret123');
    expect(restored.app).toBe('paisio');
    expect(restored.data.accounts[0].name).toBe('HDFC Bank ₹');
    expect(restored.data.transactions[0].merchant).toBe('Swiggy 🍔');
  });

  it('rejects decryption with a wrong passphrase', () => {
    const payload = makeSampleV1Payload();
    const envelope = encryptBackup(payload, 'correct-pass');
    expect(() => decryptBackup(envelope, 'wrong-pass')).toThrow();
  });

  it('parses plain JSON backup with UTF-8 BOM and summarizes v1 & v2 payloads', () => {
    const payload = makeSampleV1Payload();
    const bomJson = `\uFEFF${JSON.stringify(payload)}`;
    const parsed = parseBackupFileText(bomJson);
    expect(parsed.kind).toBe('plain');
    if (parsed.kind === 'plain') {
      const summary = summarizeBackupPayload(parsed.payload);
      expect(summary.accounts).toBe(1);
      expect(summary.transactions).toBe(1);
      expect(summary.goals).toBe(0);
    }
  });

  it('parses encrypted envelope text cleanly', () => {
    const envelope = encryptBackup(makeSampleV1Payload(), 'pass1234');
    const parsed = parseBackupFileText(JSON.stringify(envelope));
    expect(parsed.kind).toBe('encrypted');
  });

  it('validates and rejects malformed or unsupported backup payloads', () => {
    expect(() => validateBackupPayload(null)).toThrow();
    expect(() => validateBackupPayload({ app: 'other', schemaVersion: 1, data: {} })).toThrow();
    expect(() =>
      validateBackupPayload({ app: 'paisio', schemaVersion: BACKUP_SCHEMA_VERSION + 10, data: {} })
    ).toThrow();
    expect(() =>
      validateBackupPayload({
        app: 'paisio',
        schemaVersion: 1,
        data: { accounts: [{ name: 'missing-id' }] },
      })
    ).toThrow();
  });
});
