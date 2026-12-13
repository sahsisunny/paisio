import React from 'react';
import { Platform } from 'react-native';
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
import {
  computeBudgetStatuses,
  computeCashFlow,
  computeNetWorth,
  getPeriodDateRange,
} from '../domain/insights';
import { computeEmiMinor } from '../domain/loans';
import { formatMoney } from '../domain/money';
import { convertMinorCurrency } from '../domain/p2Features';
import { computeGroupBalances } from '../domain/splits';
import { CurrencyCode, LoanInstallment } from '../domain/types';
import { getSetting, loadAllCollections } from '../storage/database';
import {
  PaisioLoansDueWidget,
  PaisioQuickActionsWidget,
  PaisioSummaryWidget,
  PaisioTodayPulseWidget,
  PaisioWidgetData,
} from './PaisioWidgets';

async function loadWidgetData(): Promise<PaisioWidgetData> {
  try {
    const [collections, rawSettings] = await Promise.all([
      loadAllCollections(),
      getSetting('app_settings'),
    ]);
    const parsedSettings = rawSettings ? JSON.parse(rawSettings) : {};
    const displayCurr: CurrencyCode = parsedSettings.displayCurrency || 'INR';
    const hideBalances = Boolean(parsedSettings.hideBalances);
    const groupsEnabled = Boolean(parsedSettings.groupsEnabled);

    const installmentsByLoan: Record<string, LoanInstallment[]> = {};
    for (const inst of collections.loanInstallments) {
      if (!installmentsByLoan[inst.loanId]) installmentsByLoan[inst.loanId] = [];
      installmentsByLoan[inst.loanId].push(inst);
    }

    const netWorth = computeNetWorth(
      collections.accounts,
      collections.loans,
      installmentsByLoan
    );
    const { startISO, endISO } = getPeriodDateRange('monthly');
    const cashFlow = computeCashFlow(collections.transactions, startISO, endISO);

    const todayStr = new Date().toISOString().slice(0, 10);
    const todayCash = computeCashFlow(
      collections.transactions,
      todayStr,
      `${todayStr}T23:59:59`
    );

    const savingsPct =
      cashFlow.incomeMinor > 0
        ? Math.max(
            0,
            Math.round(((cashFlow.incomeMinor - cashFlow.spendingMinor) / cashFlow.incomeMinor) * 100)
          )
        : 0;

    let groupsNetMinor = 0;
    for (const g of collections.groups) {
      if (g.isDeleted) continue;
      const bals = computeGroupBalances(
        g,
        collections.groupExpenses,
        collections.groupSettlements
      );
      const self = bals.find((b) => b.isSelf);
      if (self) groupsNetMinor += self.netBalanceMinor;
    }

    const monthPrefix = todayStr.slice(0, 7);
    const budgetStatuses = computeBudgetStatuses(
      collections.budgets,
      collections.transactions,
      collections.categories,
      monthPrefix
    );
    const totalBudgetLimit = budgetStatuses.reduce((s, b) => s + b.budget.limitMinor, 0);
    const totalBudgetSpent = budgetStatuses.reduce((s, b) => s + b.spentMinor, 0);
    const hasBudget = totalBudgetLimit > 0;
    const budgetRemainingMinor = Math.max(0, totalBudgetLimit - totalBudgetSpent);
    const budgetUsedPct = hasBudget
      ? Math.min(100, Math.round((totalBudgetSpent / totalBudgetLimit) * 100))
      : 0;

    const activeBorrowedLoans = collections.loans.filter(
      (l) => !l.isDeleted && l.status === 'active' && l.direction === 'borrowed'
    );
    let totalMonthlyEmiMinor = 0;
    let nextUnpaid: { loanName: string; dueISO: string; amountMinor: number } | null = null;
    for (const loan of activeBorrowedLoans) {
      totalMonthlyEmiMinor += computeEmiMinor(
        loan.principalMinor,
        loan.interestRatePct,
        loan.rateUnit,
        loan.tenureMonths,
        loan.interestMethod
      );
      const unpaid = (installmentsByLoan[loan.id] ?? [])
        .filter((i) => i.status !== 'paid')
        .sort((a, b) => a.dueDateISO.localeCompare(b.dueDateISO))[0];
      if (unpaid && (!nextUnpaid || unpaid.dueDateISO < nextUnpaid.dueISO)) {
        nextUnpaid = {
          loanName: loan.name,
          dueISO: unpaid.dueDateISO,
          amountMinor: unpaid.totalMinor,
        };
      }
    }

    const fmt = (minor: number) =>
      formatMoney(convertMinorCurrency(minor, 'INR', displayCurr), displayCurr);

    return {
      netWorthText: fmt(netWorth.netWorthMinor),
      monthSpendText: fmt(cashFlow.spendingMinor),
      monthIncomeText: fmt(cashFlow.incomeMinor),
      todaySpendText: fmt(todayCash.spendingMinor),
      savingsRateText: `${savingsPct}%`,
      groupsText:
        groupsNetMinor === 0
          ? 'Settled'
          : `${groupsNetMinor > 0 ? '+' : '-'}${fmt(Math.abs(groupsNetMinor))}`,
      groupsEnabled,
      budgetRemainingText: fmt(budgetRemainingMinor),
      budgetUsedPct,
      hasBudget,
      nextEmiTitle: nextUnpaid ? nextUnpaid.loanName : 'No upcoming EMIs',
      nextEmiAmountText: nextUnpaid ? fmt(nextUnpaid.amountMinor) : fmt(0),
      nextEmiDateText: nextUnpaid ? `Due ${nextUnpaid.dueISO}` : 'All clear',
      totalMonthlyEmiText: fmt(totalMonthlyEmiMinor),
      activeLoansCount: activeBorrowedLoans.length,
      hideBalances,
    };
  } catch {
    return {
      netWorthText: '₹0',
      monthSpendText: '₹0',
      monthIncomeText: '₹0',
      todaySpendText: '₹0',
      savingsRateText: '0%',
      groupsText: 'Settled',
      groupsEnabled: false,
      budgetRemainingText: '₹0',
      budgetUsedPct: 0,
      hasBudget: false,
      nextEmiTitle: 'No upcoming EMIs',
      nextEmiAmountText: '₹0',
      nextEmiDateText: 'All clear',
      totalMonthlyEmiText: '₹0',
      activeLoansCount: 0,
      hideBalances: false,
    };
  }
}

export async function paisioWidgetTaskHandler(props: WidgetTaskHandlerProps): Promise<void> {
  const widgetName = props.widgetInfo.widgetName;

  if (
    props.widgetAction === 'WIDGET_ADDED' ||
    props.widgetAction === 'WIDGET_UPDATE' ||
    props.widgetAction === 'WIDGET_RESIZED'
  ) {
    const data = await loadWidgetData();
    if (widgetName === 'PaisioQuickActions') {
      props.renderWidget(<PaisioQuickActionsWidget groupsEnabled={data.groupsEnabled} />);
      return;
    }
    if (widgetName === 'PaisioTodayPulse') {
      props.renderWidget(<PaisioTodayPulseWidget {...data} />);
      return;
    }
    if (widgetName === 'PaisioLoansDue') {
      props.renderWidget(<PaisioLoansDueWidget {...data} />);
      return;
    }
    props.renderWidget(<PaisioSummaryWidget {...data} />);
  }
}

export function registerPaisioAndroidWidgets(): void {
  if (Platform.OS !== 'android') return;
  try {
    // Dynamically require so Expo Go (without the native widget module) never crashes
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { registerWidgetTaskHandler } = require('react-native-android-widget');
    registerWidgetTaskHandler(paisioWidgetTaskHandler);
  } catch {
    // Ignored in Expo Go / environments without native widget module
  }
}

export async function refreshPaisioAndroidWidgets(): Promise<void> {
  if (Platform.OS === 'ios') {
    try {
      const data = await loadWidgetData();
      // Dynamically require so Expo Go / Android never evaluates @expo/ui/swift-ui at startup
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { updatePaisioIosWidgets } = require('./PaisioIosWidgets');
      updatePaisioIosWidgets(data);
    } catch {
      // Ignored in Expo Go / environments without native expo-widgets
    }
    return;
  }
  if (Platform.OS !== 'android') return;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { requestWidgetUpdate } = require('react-native-android-widget');
    const data = await loadWidgetData();
    await Promise.allSettled([
      requestWidgetUpdate({
        widgetName: 'PaisioSummary',
        renderWidget: () => <PaisioSummaryWidget {...data} />,
      }),
      requestWidgetUpdate({
        widgetName: 'PaisioQuickActions',
        renderWidget: () => <PaisioQuickActionsWidget groupsEnabled={data.groupsEnabled} />,
      }),
      requestWidgetUpdate({
        widgetName: 'PaisioTodayPulse',
        renderWidget: () => <PaisioTodayPulseWidget {...data} />,
      }),
      requestWidgetUpdate({
        widgetName: 'PaisioLoansDue',
        renderWidget: () => <PaisioLoansDueWidget {...data} />,
      }),
    ]);
  } catch {
    // Ignored in Expo Go
  }
}
