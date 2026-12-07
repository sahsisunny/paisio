import { formatMoney, parseMoneyInput, toMinorUnits } from '../money';

describe('Money & Indian lakh/crore formatting', () => {
  test('formats INR with Indian lakh/crore grouping', () => {
    expect(formatMoney(12345600, 'INR')).toBe('₹1,23,456');
    expect(formatMoney(12345678950, 'INR', { showDecimals: true })).toBe('₹12,34,56,789.50');
    expect(formatMoney(-45000, 'INR')).toBe('-₹450');
  });

  test('parses Indian shorthand inputs (k, L, Cr)', () => {
    expect(parseMoneyInput('1.5k')).toBe(150000);
    expect(parseMoneyInput('2L')).toBe(20000000);
    expect(parseMoneyInput('₹1,234.50')).toBe(123450);
    expect(toMinorUnits('99.99')).toBe(9999);
  });
});

