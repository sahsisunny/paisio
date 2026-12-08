import { NativeTabs } from 'expo-router/native-tabs';
import React from 'react';
import { useT } from '../../i18n/translations';
import { useAppStore } from '../../store/AppContext';
import { useThemePalette } from '../../theme/tokens';

export default function TabsLayout() {
  const { settings } = useAppStore();
  const palette = useThemePalette(settings.themeMode);
  const t = useT(settings.language);

  return (
    <NativeTabs
      tintColor={palette.primary}
      iconColor={{ default: palette.textMuted, selected: palette.primary }}
      backgroundColor={palette.surface}
      labelVisibilityMode="labeled"
      indicatorColor={palette.primarySoft}
    >
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} md="home" />
        <NativeTabs.Trigger.Label>{t.tabs.home}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="ledger">
        <NativeTabs.Trigger.Icon
          sf={{ default: 'indianrupeesign.circle', selected: 'indianrupeesign.circle.fill' }}
          md="receipt_long"
        />
        <NativeTabs.Trigger.Label>{t.tabs.ledger}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="groups">
        <NativeTabs.Trigger.Icon sf={{ default: 'person.2', selected: 'person.2.fill' }} md="group" />
        <NativeTabs.Trigger.Label>{t.tabs.groups}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="loans">
        <NativeTabs.Trigger.Icon
          sf={{ default: 'creditcard', selected: 'creditcard.fill' }}
          md="credit_card"
        />
        <NativeTabs.Trigger.Label>{t.tabs.loans}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="insights">
        <NativeTabs.Trigger.Icon
          sf={{ default: 'chart.pie', selected: 'chart.pie.fill' }}
          md="pie_chart"
        />
        <NativeTabs.Trigger.Label>{t.tabs.insights}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}

