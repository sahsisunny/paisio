import { CurrencyCode } from './types';

const CURRENCY_SYMBOLS: Record<string, string> = {
  INR: '₹',
  USD: '$',
  EUR: '€',
  GBP: '£',
  AED: 'AED ',
  SGD: 'S$',
};

export function getCurrencySymbol(currency: CurrencyCode = 'INR'): string {
  return (CURRENCY_SYMBOLS[currency] ?? `${currency}`).trim();
}

/**
 * Converts a major-unit decimal or string (e.g. 123.45) into integer minor units (12345 paise).
 */
export function toMinorUnits(major: number | string): number {
  const num = typeof major === 'string' ? parseFloat(major.replace(/,/g, '').trim()) : major;
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100);
}

/**
 * Converts integer minor units (paise) to major units (rupees).
 */
export function toMajorUnits(minor: number): number {
  return minor / 100;
}

/**
 * Formats integer digits using the Indian numbering system (lakh/crore grouping: ##,##,###).
 */
export function formatIndianInteger(absDigits: string): string {
  if (absDigits.length <= 3) return absDigits;
  const lastThree = absDigits.slice(-3);
  const rest = absDigits.slice(0, -3);
  const groupedRest = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${groupedRest},${lastThree}`;
}

/**
 * Formats an integer amount in minor units into a display string.
 * Uses Indian lakh/crore grouping for INR (e.g. ₹1,23,456.78 or ₹1,23,456).
 */
export function formatMoney(
  minor: number,
  currency: CurrencyCode = 'INR',
  options: { showDecimals?: boolean; showSign?: boolean; compact?: boolean } = {}
): string {
  const { showDecimals = false, showSign = false, compact = false } = options;
  const symbol = CURRENCY_SYMBOLS[currency] ?? `${currency} `;
  const isNegative = minor < 0;
  const absMinor = Math.abs(Math.round(minor));

  if (compact && currency === 'INR') {
    const rupees = absMinor / 100;
    const signPrefix = isNegative ? '-' : showSign && minor > 0 ? '+' : '';
    if (rupees >= 1_00_00_000) {
      return `${signPrefix}${symbol}${(rupees / 1_00_00_000).toFixed(2)} Cr`;
    }
    if (rupees >= 1_00_000) {
      return `${signPrefix}${symbol}${(rupees / 1_00_000).toFixed(2)} L`;
    }
    if (rupees >= 1_000) {
      return `${signPrefix}${symbol}${(rupees / 1_000).toFixed(1)}k`;
    }
  }

  const whole = Math.floor(absMinor / 100);
  const frac = absMinor % 100;

  const formattedWhole =
    currency === 'INR'
      ? formatIndianInteger(String(whole))
      : whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');

  const signPrefix = isNegative ? '-' : showSign && minor > 0 ? '+' : '';
  const shouldShowFrac = showDecimals || frac !== 0;
  const fracStr = shouldShowFrac ? `.${String(frac).padStart(2, '0')}` : '';

  return `${signPrefix}${symbol}${formattedWhole}${fracStr}`;
}

/**
 * Parses a user-entered Indian or standard numeric string (supports commas, ₹, k, L, Cr).
 */
export function parseMoneyInput(raw: string): number | null {
  const cleaned = raw.replace(/[₹$€£,\s]/g, '').trim().toLowerCase();
  if (!cleaned) return null;

  const match = cleaned.match(/^(-?\d+(?:\.\d+)?)(k|l|lac|lakh|cr|crore)?$/);
  if (!match) return null;

  const base = parseFloat(match[1]);
  if (!Number.isFinite(base)) return null;

  const suffix = match[2];
  let multiplier = 1;
  if (suffix === 'k') multiplier = 1_000;
  else if (suffix === 'l' || suffix === 'lac' || suffix === 'lakh') multiplier = 1_00_000;
  else if (suffix === 'cr' || suffix === 'crore') multiplier = 1_00_00_000;

  return Math.round(base * multiplier * 100);
}

