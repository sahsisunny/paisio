import { requireOptionalNativeModule } from 'expo-modules-core';
import type { WidgetEnvironment } from 'expo-widgets';
import React from 'react';
import { Platform } from 'react-native';
import type { PaisioWidgetData } from './PaisioWidgets';

const INITIAL_WIDGET_DATA: PaisioWidgetData = {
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

interface IosWidgetInstances {
  summary: { updateSnapshot: (props: PaisioWidgetData) => void };
  quickActions: { updateSnapshot: (props: PaisioWidgetData) => void };
  todayPulse: { updateSnapshot: (props: PaisioWidgetData) => void };
  loansDue: { updateSnapshot: (props: PaisioWidgetData) => void };
}

let iosWidgets: IosWidgetInstances | null = null;

function initIosWidgets(): IosWidgetInstances | null {
  if (Platform.OS !== 'ios') return null;
  if (!requireOptionalNativeModule('ExpoWidgets')) return null;

  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { HStack, Spacer, Text, VStack } = require('@expo/ui/swift-ui');
  const {
    background,
    cornerRadius,
    font,
    foregroundStyle,
    padding,
    // eslint-disable-next-line @typescript-eslint/no-require-imports
  } = require('@expo/ui/swift-ui/modifiers');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { createWidget } = require('expo-widgets');

  const SummaryLayout = (props: PaisioWidgetData, _env: WidgetEnvironment): React.JSX.Element => {
    'widget';
    return (
      <VStack
        alignment="leading"
        spacing={8}
        modifiers={[padding({ all: 14 }), background('#0B1120')]}
      >
        <HStack alignment="center">
          <VStack alignment="leading" spacing={2}>
            <Text modifiers={[font({ size: 10, weight: 'bold' }), foregroundStyle('#5EEAD4')]}>
              PAISIO · NET WORTH
            </Text>
            <Text
              modifiers={[
                font({ size: 22, weight: 'heavy', design: 'rounded' }),
                foregroundStyle('#F8FAFC'),
              ]}
            >
              {props.hideBalances ? '••••••' : props.netWorthText}
            </Text>
          </VStack>
          <Spacer />
        </HStack>

        <Spacer />

        <HStack spacing={6}>
          <VStack
            alignment="leading"
            spacing={2}
            modifiers={[padding({ all: 8 }), background('#1E293B'), cornerRadius(10)]}
          >
            <Text modifiers={[font({ size: 10 }), foregroundStyle('#94A3B8')]}>Spend</Text>
            <Text modifiers={[font({ size: 12, weight: 'bold' }), foregroundStyle('#FB7185')]}>
              {props.hideBalances ? '••••' : props.monthSpendText}
            </Text>
          </VStack>

          <VStack
            alignment="leading"
            spacing={2}
            modifiers={[padding({ all: 8 }), background('#1E293B'), cornerRadius(10)]}
          >
            <Text modifiers={[font({ size: 10 }), foregroundStyle('#94A3B8')]}>Income</Text>
            <Text modifiers={[font({ size: 12, weight: 'bold' }), foregroundStyle('#34D399')]}>
              {props.hideBalances ? '••••' : props.monthIncomeText}
            </Text>
          </VStack>

          <VStack
            alignment="leading"
            spacing={2}
            modifiers={[padding({ all: 8 }), background('#1E293B'), cornerRadius(10)]}
          >
            <Text modifiers={[font({ size: 10 }), foregroundStyle('#94A3B8')]}>
              {props.groupsEnabled ? 'Groups' : 'Saved'}
            </Text>
            <Text modifiers={[font({ size: 12, weight: 'bold' }), foregroundStyle('#5EEAD4')]}>
              {props.hideBalances
                ? '••••'
                : props.groupsEnabled
                  ? props.groupsText
                  : props.savingsRateText}
            </Text>
          </VStack>
        </HStack>
      </VStack>
    );
  };

  const QuickActionsLayout = (props: PaisioWidgetData, _env: WidgetEnvironment): React.JSX.Element => {
    'widget';
    return (
      <VStack
        alignment="leading"
        spacing={8}
        modifiers={[padding({ all: 12 }), background('#0B1120')]}
      >
        <Text modifiers={[font({ size: 10, weight: 'bold' }), foregroundStyle('#5EEAD4')]}>
          PAISIO · QUICK ACTIONS
        </Text>
        <HStack spacing={6}>
          <VStack
            alignment="center"
            modifiers={[padding({ vertical: 10, horizontal: 8 }), background('#E11D48'), cornerRadius(10)]}
          >
            <Text modifiers={[font({ size: 11, weight: 'bold' }), foregroundStyle('#FFFFFF')]}>
              + Expense
            </Text>
          </VStack>
          <VStack
            alignment="center"
            modifiers={[
              padding({ vertical: 10, horizontal: 8 }),
              background(props.groupsEnabled ? '#0F766E' : '#059669'),
              cornerRadius(10),
            ]}
          >
            <Text modifiers={[font({ size: 11, weight: 'bold' }), foregroundStyle('#FFFFFF')]}>
              {props.groupsEnabled ? 'Groups' : '+ Income'}
            </Text>
          </VStack>
          <VStack
            alignment="center"
            modifiers={[padding({ vertical: 10, horizontal: 8 }), background('#7C3AED'), cornerRadius(10)]}
          >
            <Text modifiers={[font({ size: 11, weight: 'bold' }), foregroundStyle('#FFFFFF')]}>
              Loans
            </Text>
          </VStack>
        </HStack>
      </VStack>
    );
  };

  const TodayPulseLayout = (props: PaisioWidgetData, _env: WidgetEnvironment): React.JSX.Element => {
    'widget';
    return (
      <VStack
        alignment="leading"
        spacing={8}
        modifiers={[padding({ all: 14 }), background('#0B1120')]}
      >
        <HStack alignment="center">
          <VStack alignment="leading" spacing={2}>
            <Text modifiers={[font({ size: 10, weight: 'bold' }), foregroundStyle('#FDA4AF')]}>
              TODAY&apos;S SPEND
            </Text>
            <Text
              modifiers={[
                font({ size: 22, weight: 'heavy', design: 'rounded' }),
                foregroundStyle('#FFFFFF'),
              ]}
            >
              {props.hideBalances ? '••••' : props.todaySpendText}
            </Text>
          </VStack>
          <Spacer />
        </HStack>

        <Spacer />

        <HStack
          alignment="center"
          modifiers={[padding({ all: 8 }), background('#1E293B'), cornerRadius(10)]}
        >
          <Text modifiers={[font({ size: 11, weight: 'semibold' }), foregroundStyle('#94A3B8')]}>
            {props.hasBudget ? `Budget (${props.budgetUsedPct}%)` : 'Month Spend'}
          </Text>
          <Spacer />
          <Text modifiers={[font({ size: 12, weight: 'bold' }), foregroundStyle('#5EEAD4')]}>
            {props.hideBalances
              ? '••••'
              : props.hasBudget
                ? props.budgetRemainingText
                : props.monthSpendText}
          </Text>
        </HStack>
      </VStack>
    );
  };

  const LoansDueLayout = (props: PaisioWidgetData, _env: WidgetEnvironment): React.JSX.Element => {
    'widget';
    return (
      <VStack
        alignment="leading"
        spacing={6}
        modifiers={[padding({ all: 14 }), background('#0B1120')]}
      >
        <HStack alignment="center">
          <Text modifiers={[font({ size: 10, weight: 'bold' }), foregroundStyle('#C4B5FD')]}>
            {`UPCOMING EMI · ${props.activeLoansCount} ACTIVE`}
          </Text>
          <Spacer />
        </HStack>

        <Text modifiers={[font({ size: 13, weight: 'bold' }), foregroundStyle('#F8FAFC')]}>
          {props.nextEmiTitle}
        </Text>

        <Spacer />

        <HStack alignment="center">
          <Text
            modifiers={[
              font({ size: 19, weight: 'heavy', design: 'rounded' }),
              foregroundStyle('#A78BFA'),
            ]}
          >
            {props.hideBalances ? '••••' : props.nextEmiAmountText}
          </Text>
          <Spacer />
          <Text modifiers={[font({ size: 11, weight: 'semibold' }), foregroundStyle('#94A3B8')]}>
            {props.nextEmiDateText}
          </Text>
        </HStack>
      </VStack>
    );
  };

  return {
    summary: createWidget('PaisioSummary', SummaryLayout, INITIAL_WIDGET_DATA),
    quickActions: createWidget('PaisioQuickActions', QuickActionsLayout, INITIAL_WIDGET_DATA),
    todayPulse: createWidget('PaisioTodayPulse', TodayPulseLayout, INITIAL_WIDGET_DATA),
    loansDue: createWidget('PaisioLoansDue', LoansDueLayout, INITIAL_WIDGET_DATA),
  };
}

export function updatePaisioIosWidgets(data: PaisioWidgetData): void {
  if (Platform.OS !== 'ios') return;
  try {
    if (!iosWidgets) {
      iosWidgets = initIosWidgets();
    }
    if (!iosWidgets) return;
    iosWidgets.summary.updateSnapshot(data);
    iosWidgets.quickActions.updateSnapshot(data);
    iosWidgets.todayPulse.updateSnapshot(data);
    iosWidgets.loansDue.updateSnapshot(data);
  } catch {
    // Ignored in Expo Go / environments without the native expo-widgets extension
  }
}
