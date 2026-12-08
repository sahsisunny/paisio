import React from 'react';
import { Platform } from 'react-native';
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
import { computeCashFlow, computeNetWorth, getPeriodDateRange } from '../domain/insights';
import { formatMoney } from '../domain/money';
import { convertMinorCurrency } from '../domain/p2Features';
import { computeGroupBalances } from '../domain/splits';
import { CurrencyCode, LoanInstallment } from '../domain/types';
import { getSetting, loadAllCollections } from '../storage/database';
import {
  PaisioQuickActionsWidget,
  PaisioSummaryWidget,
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

    const fmt = (minor: number) =>
      formatMoney(convertMinorCurrency(minor, 'INR', displayCurr), displayCurr);

    return {
      netWorthText: fmt(netWorth.netWorthMinor),
      monthSpendText: fmt(cashFlow.spendingMinor),
      monthIncomeText: fmt(cashFlow.incomeMinor),
      groupsText:
        groupsNetMinor === 0
          ? 'Settled'
          : `${groupsNetMinor > 0 ? '+' : '-'}${fmt(Math.abs(groupsNetMinor))}`,
      hideBalances,
    };
  } catch {
    return {
      netWorthText: '₹0',
      monthSpendText: '₹0',
      monthIncomeText: '₹0',
      groupsText: 'Settled',
      hideBalances: false,
    };
  }
}

export async function paisioWidgetTaskHandler(props: WidgetTaskHandlerProps): Promise<void> {
  const widgetName = props.widgetInfo.widgetName;

  if (props.widgetAction === 'WIDGET_ADDED' || props.widgetAction === 'WIDGET_UPDATE' || props.widgetAction === 'WIDGET_RESIZED') {
    if (widgetName === 'PaisioQuickActions') {
      props.renderWidget(<PaisioQuickActionsWidget />);
      return;
    }
    const data = await loadWidgetData();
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
        renderWidget: () => <PaisioQuickActionsWidget />,
      }),
    ]);
  } catch {
    // Ignored in Expo Go
  }
}
