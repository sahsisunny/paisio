import { generateId } from './ledger';
import { formatMoney } from './money';
import { InstallmentStatus, InterestMethod, InterestRateUnit, Loan, LoanInstallment } from './types';

/**
 * Converts a rate (either % per annum or % per month) into a monthly decimal rate.
 */
export function getMonthlyRateDecimal(interestRatePct: number, rateUnit: InterestRateUnit): number {
  if (interestRatePct <= 0) return 0;
  return rateUnit === 'per_month' ? interestRatePct / 100 : interestRatePct / 12 / 100;
}

/**
 * Computes standard EMI in minor units (paise).
 */
export function computeEmiMinor(
  principalMinor: number,
  interestRatePct: number,
  rateUnit: InterestRateUnit,
  tenureMonths: number,
  method: InterestMethod
): number {
  if (tenureMonths <= 0 || principalMinor <= 0) return 0;
  if (method === 'zero' || interestRatePct <= 0) {
    return Math.round(principalMinor / tenureMonths);
  }
  const r = getMonthlyRateDecimal(interestRatePct, rateUnit);
  if (method === 'flat') {
    const totalInterest = principalMinor * r * tenureMonths;
    return Math.round((principalMinor + totalInterest) / tenureMonths);
  }
  // Reducing balance
  const factor = Math.pow(1 + r, tenureMonths);
  return Math.round((principalMinor * r * factor) / (factor - 1));
}

function addMonthsClamped(startDateISO: string, monthsToAdd: number, targetDay: number): string {
  const base = new Date(startDateISO);
  const year = base.getUTCFullYear();
  const month = base.getUTCMonth() + monthsToAdd;
  const firstOfTarget = new Date(Date.UTC(year, month, 1));
  const lastDayOfMonth = new Date(
    Date.UTC(firstOfTarget.getUTCFullYear(), firstOfTarget.getUTCMonth() + 1, 0)
  ).getUTCDate();
  const day = Math.min(Math.max(1, targetDay), lastDayOfMonth);
  return new Date(
    Date.UTC(firstOfTarget.getUTCFullYear(), firstOfTarget.getUTCMonth(), day)
  )
    .toISOString()
    .slice(0, 10);
}

/**
 * Generates the complete amortization schedule for a loan.
 * PRD 4.3 guarantee: principal parts sum EXACTLY to loan.principalMinor.
 */
export function generateLoanSchedule(
  loan: Loan,
  referenceDateISO = new Date().toISOString().slice(0, 10)
): LoanInstallment[] {
  const { principalMinor, interestRatePct, rateUnit, interestMethod, tenureMonths } = loan;
  if (tenureMonths <= 0 || principalMinor <= 0) return [];

  const r = getMonthlyRateDecimal(interestRatePct, rateUnit);
  const emiMinor = computeEmiMinor(principalMinor, interestRatePct, rateUnit, tenureMonths, interestMethod);
  const installments: LoanInstallment[] = [];

  let remainingPrincipal = principalMinor;
  const flatInterestPerMonth =
    interestMethod === 'flat' && r > 0 ? Math.round(principalMinor * r) : 0;

  for (let i = 1; i <= tenureMonths; i++) {
    const dueDateISO = addMonthsClamped(loan.startDateISO, i, loan.emiDayOfMonth || 5);
    const isLast = i === tenureMonths;

    let interestMinor = 0;
    let principalPart = 0;

    if (interestMethod === 'zero' || r === 0) {
      interestMinor = 0;
      principalPart = isLast ? remainingPrincipal : Math.min(emiMinor, remainingPrincipal);
    } else if (interestMethod === 'flat') {
      interestMinor = flatInterestPerMonth;
      principalPart = isLast ? remainingPrincipal : Math.min(emiMinor - interestMinor, remainingPrincipal);
    } else {
      // Reducing balance
      interestMinor = Math.round(remainingPrincipal * r);
      if (isLast) {
        principalPart = remainingPrincipal;
      } else {
        principalPart = Math.max(0, Math.min(emiMinor - interestMinor, remainingPrincipal));
      }
    }

    remainingPrincipal -= principalPart;
    const totalMinor = principalPart + interestMinor;

    let status: InstallmentStatus = 'upcoming';
    if (dueDateISO < referenceDateISO) status = 'overdue';
    else if (dueDateISO === referenceDateISO) status = 'due';

    installments.push({
      id: generateId('inst'),
      loanId: loan.id,
      installmentNumber: i,
      dueDateISO,
      principalMinor: principalPart,
      interestMinor,
      totalMinor,
      remainingPrincipalAfterMinor: remainingPrincipal,
      status,
    });
  }

  return installments;
}

export interface PrepaymentSimulation {
  extraPaymentMinor: number;
  mode: 'reduce_tenure' | 'reduce_emi';
  originalTotalInterestMinor: number;
  newTotalInterestMinor: number;
  interestSavedMinor: number;
  originalMonthsRemaining: number;
  newMonthsRemaining: number;
  monthsSaved: number;
  newEmiMinor: number;
  newPayoffDateISO: string;
}

/**
 * Simulates a one-time lump-sum prepayment on remaining principal.
 */
export function simulatePrepayment(
  loan: Loan,
  remainingInstallments: LoanInstallment[],
  extraPaymentMinor: number,
  mode: 'reduce_tenure' | 'reduce_emi' = 'reduce_tenure'
): PrepaymentSimulation {
  const unpaid = remainingInstallments.filter((inst) => inst.status !== 'paid');
  const originalMonthsRemaining = unpaid.length;
  const originalTotalInterestMinor = unpaid.reduce((acc, inst) => acc + inst.interestMinor, 0);
  const currentPrincipal = unpaid.reduce((acc, inst) => acc + inst.principalMinor, 0);

  if (unpaid.length === 0 || currentPrincipal <= 0) {
    return {
      extraPaymentMinor,
      mode,
      originalTotalInterestMinor: 0,
      newTotalInterestMinor: 0,
      interestSavedMinor: 0,
      originalMonthsRemaining: 0,
      newMonthsRemaining: 0,
      monthsSaved: 0,
      newEmiMinor: 0,
      newPayoffDateISO: new Date().toISOString().slice(0, 10),
    };
  }

  const newPrincipal = Math.max(0, currentPrincipal - extraPaymentMinor);
  const r = getMonthlyRateDecimal(loan.interestRatePct, loan.rateUnit);
  const currentEmi = unpaid[0].totalMinor;

  if (newPrincipal === 0) {
    return {
      extraPaymentMinor,
      mode,
      originalTotalInterestMinor,
      newTotalInterestMinor: 0,
      interestSavedMinor: originalTotalInterestMinor,
      originalMonthsRemaining,
      newMonthsRemaining: 0,
      monthsSaved: originalMonthsRemaining,
      newEmiMinor: 0,
      newPayoffDateISO: new Date().toISOString().slice(0, 10),
    };
  }

  if (mode === 'reduce_emi' || loan.interestMethod !== 'reducing' || r === 0) {
    const newEmi = computeEmiMinor(
      newPrincipal,
      loan.interestRatePct,
      loan.rateUnit,
      originalMonthsRemaining,
      loan.interestMethod
    );
    const simulatedLoan: Loan = {
      ...loan,
      principalMinor: newPrincipal,
      tenureMonths: originalMonthsRemaining,
    };
    const newSchedule = generateLoanSchedule(simulatedLoan);
    const newTotalInterest = newSchedule.reduce((acc, s) => acc + s.interestMinor, 0);
    return {
      extraPaymentMinor,
      mode,
      originalTotalInterestMinor,
      newTotalInterestMinor: newTotalInterest,
      interestSavedMinor: Math.max(0, originalTotalInterestMinor - newTotalInterest),
      originalMonthsRemaining,
      newMonthsRemaining: originalMonthsRemaining,
      monthsSaved: 0,
      newEmiMinor: newEmi,
      newPayoffDateISO: unpaid[unpaid.length - 1].dueDateISO,
    };
  }

  // Reduce tenure while keeping EMI constant
  let rem = newPrincipal;
  let months = 0;
  let newTotalInterest = 0;
  const maxMonths = originalMonthsRemaining * 2;
  while (rem > 0 && months < maxMonths) {
    months++;
    const interest = Math.round(rem * r);
    const principalPaid = Math.min(rem, Math.max(1, currentEmi - interest));
    newTotalInterest += interest;
    rem -= principalPaid;
  }

  const startRef = unpaid[0].dueDateISO;
  const newPayoffDateISO = addMonthsClamped(startRef, Math.max(0, months - 1), loan.emiDayOfMonth || 5);

  return {
    extraPaymentMinor,
    mode,
    originalTotalInterestMinor,
    newTotalInterestMinor: newTotalInterest,
    interestSavedMinor: Math.max(0, originalTotalInterestMinor - newTotalInterest),
    originalMonthsRemaining,
    newMonthsRemaining: months,
    monthsSaved: Math.max(0, originalMonthsRemaining - months),
    newEmiMinor: currentEmi,
    newPayoffDateISO,
  };
}

/**
 * PRD Principle 11: Reminders about money owed are respectful and never shaming.
 */
export function buildPoliteReminderMessage(
  counterpartyName: string,
  amountMinor: number,
  dueDateISO: string,
  lang: string = 'en'
): string {
  const formatted = formatMoney(amountMinor, 'INR');
  if (lang === 'hi') {
    return `नमस्ते ${counterpartyName}, एक विनम्र याद दिलाना: ${dueDateISO} को ${formatted} की राशि देय है। जब भी सुविधा हो कृपया अपडेट करें। धन्यवाद!`;
  }
  return `Hi ${counterpartyName}, just a gentle reminder about ${formatted} due on ${dueDateISO}. No rush if you've already sent it — let me know whenever convenient. Thanks!`;
}

