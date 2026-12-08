import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';

export interface PaisioWidgetData {
  netWorthText: string;
  monthSpendText: string;
  monthIncomeText: string;
  groupsText: string;
  hideBalances?: boolean;
}

export const PaisioSummaryWidget: React.FC<PaisioWidgetData> = ({
  netWorthText,
  monthSpendText,
  monthIncomeText,
  groupsText,
  hideBalances,
}) => {
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: 'paisio://' }}
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: '#0F172A',
        borderRadius: 20,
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
            style={{ fontSize: 11, fontWeight: '700', color: '#99F6E4' }}
          />
          <TextWidget
            text={hideBalances ? '••••' : netWorthText}
            style={{ fontSize: 22, fontWeight: '800', color: '#FFFFFF', marginTop: 2 }}
          />
        </FlexWidget>
        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: 'paisio://ledger' }}
          style={{
            backgroundColor: '#0F766E',
            borderRadius: 12,
            paddingHorizontal: 10,
            paddingVertical: 6,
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
          style={{ flexDirection: 'column' }}
        >
          <TextWidget text="Spend" style={{ fontSize: 10, color: '#94A3B8' }} />
          <TextWidget
            text={hideBalances ? '••••' : monthSpendText}
            style={{ fontSize: 13, fontWeight: '700', color: '#FB7185' }}
          />
        </FlexWidget>

        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: 'paisio://insights' }}
          style={{ flexDirection: 'column' }}
        >
          <TextWidget text="Income" style={{ fontSize: 10, color: '#94A3B8' }} />
          <TextWidget
            text={hideBalances ? '••••' : monthIncomeText}
            style={{ fontSize: 13, fontWeight: '700', color: '#34D399' }}
          />
        </FlexWidget>

        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: 'paisio://groups' }}
          style={{ flexDirection: 'column' }}
        >
          <TextWidget text="Groups" style={{ fontSize: 10, color: '#94A3B8' }} />
          <TextWidget
            text={hideBalances ? '••••' : groupsText}
            style={{ fontSize: 13, fontWeight: '700', color: '#5EEAD4' }}
          />
        </FlexWidget>
      </FlexWidget>
    </FlexWidget>
  );
};

export const PaisioQuickActionsWidget: React.FC = () => {
  const actions = [
    { label: 'Expense', uri: 'paisio://ledger', bg: '#E11D48' as const },
    { label: 'Groups', uri: 'paisio://groups', bg: '#0F766E' as const },
    { label: 'Loans', uri: 'paisio://loans', bg: '#7C3AED' as const },
    { label: 'Insights', uri: 'paisio://insights', bg: '#2563EB' as const },
  ];

  return (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: '#0F172A',
        borderRadius: 18,
        padding: 10,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}
    >
      {actions.map((item) => (
        <FlexWidget
          key={item.label}
          clickAction="OPEN_URI"
          clickActionData={{ uri: item.uri }}
          style={{
            backgroundColor: item.bg,
            borderRadius: 12,
            paddingHorizontal: 10,
            paddingVertical: 10,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <TextWidget
            text={item.label}
            style={{ fontSize: 12, fontWeight: '700', color: '#FFFFFF' }}
          />
        </FlexWidget>
      ))}
    </FlexWidget>
  );
};
