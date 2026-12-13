import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';

export interface PaisioWidgetData {
  netWorthText: string;
  monthSpendText: string;
  monthIncomeText: string;
  todaySpendText: string;
  savingsRateText: string;
  groupsText: string;
  groupsEnabled?: boolean;
  budgetRemainingText: string;
  budgetUsedPct: number;
  hasBudget: boolean;
  nextEmiTitle: string;
  nextEmiAmountText: string;
  nextEmiDateText: string;
  totalMonthlyEmiText: string;
  activeLoansCount: number;
  hideBalances?: boolean;
}

export const PaisioSummaryWidget: React.FC<PaisioWidgetData> = ({
  netWorthText,
  monthSpendText,
  monthIncomeText,
  savingsRateText,
  groupsText,
  groupsEnabled,
  hideBalances,
}) => {
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: 'paisio://' }}
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: '#0B1120',
        borderRadius: 22,
        padding: 14,
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
    >
      <FlexWidget
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          width: 'match_parent',
        }}
      >
        <FlexWidget style={{ flexDirection: 'column' }}>
          <TextWidget
            text="PAISIO · NET WORTH"
            style={{ fontSize: 10, fontWeight: '700', color: '#5EEAD4' }}
          />
          <TextWidget
            text={hideBalances ? '••••••' : netWorthText}
            style={{ fontSize: 23, fontWeight: '800', color: '#F8FAFC', marginTop: 2 }}
          />
        </FlexWidget>
        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: 'paisio://ledger' }}
          style={{
            backgroundColor: '#0F766E',
            borderRadius: 14,
            paddingHorizontal: 12,
            paddingVertical: 7,
          }}
        >
          <TextWidget
            text="+ Add"
            style={{ fontSize: 12, fontWeight: '700', color: '#FFFFFF' }}
          />
        </FlexWidget>
      </FlexWidget>

      <FlexWidget
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          width: 'match_parent',
          marginTop: 8,
        }}
      >
        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: 'paisio://ledger' }}
          style={{
            flexDirection: 'column',
            backgroundColor: '#1E293B',
            borderRadius: 12,
            paddingHorizontal: 10,
            paddingVertical: 7,
            flex: 1,
            marginRight: 6,
          }}
        >
          <TextWidget text="Spend" style={{ fontSize: 10, color: '#94A3B8' }} />
          <TextWidget
            text={hideBalances ? '••••' : monthSpendText}
            style={{ fontSize: 13, fontWeight: '700', color: '#FB7185', marginTop: 2 }}
          />
        </FlexWidget>

        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: 'paisio://insights' }}
          style={{
            flexDirection: 'column',
            backgroundColor: '#1E293B',
            borderRadius: 12,
            paddingHorizontal: 10,
            paddingVertical: 7,
            flex: 1,
            marginRight: 6,
          }}
        >
          <TextWidget text="Income" style={{ fontSize: 10, color: '#94A3B8' }} />
          <TextWidget
            text={hideBalances ? '••••' : monthIncomeText}
            style={{ fontSize: 13, fontWeight: '700', color: '#34D399', marginTop: 2 }}
          />
        </FlexWidget>

        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: groupsEnabled ? 'paisio://groups' : 'paisio://insights' }}
          style={{
            flexDirection: 'column',
            backgroundColor: '#1E293B',
            borderRadius: 12,
            paddingHorizontal: 10,
            paddingVertical: 7,
            flex: 1,
          }}
        >
          <TextWidget
            text={groupsEnabled ? 'Groups' : 'Saved'}
            style={{ fontSize: 10, color: '#94A3B8' }}
          />
          <TextWidget
            text={hideBalances ? '••••' : groupsEnabled ? groupsText : savingsRateText}
            style={{ fontSize: 13, fontWeight: '700', color: '#5EEAD4', marginTop: 2 }}
          />
        </FlexWidget>
      </FlexWidget>
    </FlexWidget>
  );
};

export const PaisioQuickActionsWidget: React.FC<{ groupsEnabled?: boolean }> = ({
  groupsEnabled,
}) => {
  const actions = [
    { label: '+ Expense', uri: 'paisio://ledger', bg: '#E11D48' as const },
    groupsEnabled
      ? { label: 'Groups', uri: 'paisio://groups', bg: '#0F766E' as const }
      : { label: '+ Income', uri: 'paisio://ledger', bg: '#059669' as const },
    { label: 'Loans', uri: 'paisio://loans', bg: '#7C3AED' as const },
    { label: 'Insights', uri: 'paisio://insights', bg: '#2563EB' as const },
  ];

  return (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: '#0B1120',
        borderRadius: 20,
        padding: 8,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}
    >
      {actions.map((item, idx) => (
        <FlexWidget
          key={item.label}
          clickAction="OPEN_URI"
          clickActionData={{ uri: item.uri }}
          style={{
            backgroundColor: item.bg,
            borderRadius: 14,
            paddingHorizontal: 8,
            paddingVertical: 11,
            flex: 1,
            marginRight: idx < actions.length - 1 ? 6 : 0,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <TextWidget
            text={item.label}
            style={{ fontSize: 11, fontWeight: '700', color: '#FFFFFF' }}
          />
        </FlexWidget>
      ))}
    </FlexWidget>
  );
};

export const PaisioTodayPulseWidget: React.FC<PaisioWidgetData> = ({
  todaySpendText,
  monthSpendText,
  budgetRemainingText,
  budgetUsedPct,
  hasBudget,
  hideBalances,
}) => {
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: 'paisio://ledger' }}
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: '#0B1120',
        borderRadius: 22,
        padding: 14,
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
    >
      <FlexWidget
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          width: 'match_parent',
        }}
      >
        <FlexWidget style={{ flexDirection: 'column' }}>
          <TextWidget
            text="TODAY'S SPEND"
            style={{ fontSize: 10, fontWeight: '700', color: '#FDA4AF' }}
          />
          <TextWidget
            text={hideBalances ? '••••' : todaySpendText}
            style={{ fontSize: 22, fontWeight: '800', color: '#FFFFFF', marginTop: 2 }}
          />
        </FlexWidget>
        <FlexWidget
          style={{
            backgroundColor: '#1E293B',
            borderRadius: 12,
            paddingHorizontal: 10,
            paddingVertical: 6,
          }}
        >
          <TextWidget
            text={`Month ${hideBalances ? '••••' : monthSpendText}`}
            style={{ fontSize: 11, fontWeight: '700', color: '#CBD5E1' }}
          />
        </FlexWidget>
      </FlexWidget>

      <FlexWidget
        style={{
          backgroundColor: '#1E293B',
          borderRadius: 12,
          paddingHorizontal: 10,
          paddingVertical: 8,
          width: 'match_parent',
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <TextWidget
          text={hasBudget ? `Budget Left (${budgetUsedPct}% used)` : 'Tap to log an expense'}
          style={{ fontSize: 11, color: '#94A3B8', fontWeight: '600' }}
        />
        <TextWidget
          text={hasBudget ? (hideBalances ? '••••' : budgetRemainingText) : '+ Log'}
          style={{ fontSize: 12, color: '#5EEAD4', fontWeight: '800' }}
        />
      </FlexWidget>
    </FlexWidget>
  );
};

export const PaisioLoansDueWidget: React.FC<PaisioWidgetData> = ({
  nextEmiTitle,
  nextEmiAmountText,
  nextEmiDateText,
  totalMonthlyEmiText,
  activeLoansCount,
  hideBalances,
}) => {
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: 'paisio://loans' }}
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: '#0B1120',
        borderRadius: 22,
        padding: 14,
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
    >
      <FlexWidget
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          width: 'match_parent',
        }}
      >
        <TextWidget
          text={`UPCOMING EMI · ${activeLoansCount} ACTIVE`}
          style={{ fontSize: 10, fontWeight: '700', color: '#C4B5FD' }}
        />
        <TextWidget
          text={hideBalances ? '••••' : `${totalMonthlyEmiText}/mo`}
          style={{ fontSize: 11, fontWeight: '700', color: '#94A3B8' }}
        />
      </FlexWidget>

      <FlexWidget style={{ flexDirection: 'column', marginTop: 4 }}>
        <TextWidget
          text={nextEmiTitle}
          style={{ fontSize: 14, fontWeight: '700', color: '#F8FAFC' }}
        />
        <FlexWidget
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            width: 'match_parent',
            marginTop: 4,
          }}
        >
          <TextWidget
            text={hideBalances ? '••••' : nextEmiAmountText}
            style={{ fontSize: 20, fontWeight: '800', color: '#A78BFA' }}
          />
          <TextWidget
            text={nextEmiDateText}
            style={{ fontSize: 11, fontWeight: '600', color: '#94A3B8' }}
          />
        </FlexWidget>
      </FlexWidget>
    </FlexWidget>
  );
};
