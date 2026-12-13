import Ionicons from '@expo/vector-icons/Ionicons';
import { NativeTabs } from 'expo-router/native-tabs';
import React from 'react';
import { Platform } from 'react-native';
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
      backgroundColor={Platform.OS === 'android' ? palette.surface : undefined}
      labelVisibilityMode="labeled"
      indicatorColor={palette.primarySoft}
      rippleColor={palette.primarySoft}
      labelStyle={{
        default: { color: palette.textMuted, fontSize: 12, fontWeight: '600' },
        selected: { color: palette.primary, fontSize: 12, fontWeight: '700' },
      }}
    >
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Icon
          sf={{ default: 'house', selected: 'house.fill' }}
          src={{
            default: <NativeTabs.Trigger.VectorIcon family={Ionicons} name="home-outline" />,
            selected: <NativeTabs.Trigger.VectorIcon family={Ionicons} name="home" />,
          }}
        />
        <NativeTabs.Trigger.Label>{t.tabs.home}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="ledger">
        <NativeTabs.Trigger.Icon
          sf={{ default: 'indianrupeesign.circle', selected: 'indianrupeesign.circle.fill' }}
          src={{
            default: <NativeTabs.Trigger.VectorIcon family={Ionicons} name="receipt-outline" />,
            selected: <NativeTabs.Trigger.VectorIcon family={Ionicons} name="receipt" />,
          }}
        />
        <NativeTabs.Trigger.Label>{t.tabs.ledger}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="groups" hidden={!settings.groupsEnabled}>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'person.2', selected: 'person.2.fill' }}
          src={{
            default: <NativeTabs.Trigger.VectorIcon family={Ionicons} name="people-outline" />,
            selected: <NativeTabs.Trigger.VectorIcon family={Ionicons} name="people" />,
          }}
        />
        <NativeTabs.Trigger.Label>{t.tabs.groups}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="loans">
        <NativeTabs.Trigger.Icon
          sf={{ default: 'creditcard', selected: 'creditcard.fill' }}
          src={{
            default: <NativeTabs.Trigger.VectorIcon family={Ionicons} name="card-outline" />,
            selected: <NativeTabs.Trigger.VectorIcon family={Ionicons} name="card" />,
          }}
        />
        <NativeTabs.Trigger.Label>{t.tabs.loans}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="insights">
        <NativeTabs.Trigger.Icon
          sf={{ default: 'chart.pie', selected: 'chart.pie.fill' }}
          src={{
            default: <NativeTabs.Trigger.VectorIcon family={Ionicons} name="pie-chart-outline" />,
            selected: <NativeTabs.Trigger.VectorIcon family={Ionicons} name="pie-chart" />,
          }}
        />
        <NativeTabs.Trigger.Label>{t.tabs.insights}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}

