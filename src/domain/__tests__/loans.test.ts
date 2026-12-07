import { createSyncMetadata } from '../ledger';
import {
  buildPoliteReminderMessage,
  generateLoanSchedule,
  simulatePrepayment,
} from '../loans';
import { Loan } from '../types';

function makeLoan(overrides: Partial<Loan> = {}): Loan {
  return {
    ...createSyncMetadata('loan'),
    name: 'Test Loan',
    direction: 'borrowed',
    kind: 'personal',
    counterpartyName: 'HDFC',
    principalMinor: 50000000, // ₹5,00,000
    interestRatePct: 10.5,
    rateUnit: 'per_annum',
    interestMethod: 'reducing',
    tenureMonths: 36,
    startDateISO: '2026-01-01',
    emiDayOfMonth: 5,
    reminderEnabled: true,
    status: 'active',
    currency: 'INR',
    ...overrides,
  };
}

describe('Loan schedules & prepayment', () => {
  test('reducing balance principal parts sum EXACTLY to loan principal', () => {
    const loan = makeLoan({ principalMinor: 50000000, tenureMonths: 36, interestRatePct: 9.25 });
    const schedule = generateLoanSchedule(loan, '2026-01-01');
    expect(schedule).toHaveLength(36);
    const sumPrincipal = schedule.reduce((s, i) => s + i.principalMinor, 0);
    expect(sumPrincipal).toBe(50000000);
    expect(schedule[schedule.length - 1].remainingPrincipalAfterMinor).toBe(0);
  });

  test('flat rate and informal per_month interest sum EXACTLY to loan principal', () => {
    const flatLoan = makeLoan({
      principalMinor: 10000000,
      interestRatePct: 1.5,
      rateUnit: 'per_month',
      interestMethod: 'flat',
      tenureMonths: 13,
    });
    const schedule = generateLoanSchedule(flatLoan, '2026-01-01');
    expect(schedule.reduce((s, i) => s + i.principalMinor, 0)).toBe(10000000);
    expect(schedule[0].interestMinor).toBe(150000); // 1.5% of ₹1,00,000 = ₹1,500
  });

  test('prepayment simulator saves interest and months', () => {
    const loan = makeLoan({ principalMinor: 50000000, tenureMonths: 36, interestRatePct: 10 });
    const schedule = generateLoanSchedule(loan, '2026-01-01');
    const sim = simulatePrepayment(loan, schedule, 10000000, 'reduce_tenure');
    expect(sim.interestSavedMinor).toBeGreaterThan(0);
    expect(sim.monthsSaved).toBeGreaterThan(0);
    expect(sim.newMonthsRemaining).toBeLessThan(36);
  });

  test('polite reminder message supports English and Hindi', () => {
    expect(buildPoliteReminderMessage('Amit', 500000, '2026-12-10', 'en')).toContain('₹5,000');
    expect(buildPoliteReminderMessage('अमित', 500000, '2026-12-10', 'hi')).toContain('नमस्ते');
  });
});

