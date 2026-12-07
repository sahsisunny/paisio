import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import React, { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppLockGate } from './src/components/AppLockGate';
import { GlassSurface } from './src/components/GlassSurface';
import { useT } from './src/i18n/translations';
import { GroupsScreen } from './src/screens/GroupsScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { InsightsScreen } from './src/screens/InsightsScreen';
import { LedgerScreen } from './src/screens/LedgerScreen';
import { LoansScreen } from './src/screens/LoansScreen';
import { OnboardingScreen } from './src/screens/OnboardingScreen';
import { AppProvider, useAppStore } from './src/store/AppContext';
import { CARD_SHADOW, SPACING, TYPOGRAPHY, useThemePalette } from './src/theme/tokens';

type MainTab = 'home' | 'ledger' | 'groups' | 'loans' | 'insights';

const TAB_ICONS: Record<MainTab, keyof typeof Ionicons.glyphMap> = {
  home: 'home',
  ledger: 'receipt',
  groups: 'people',
  loans: 'card',
  insights: 'pie-chart',
};

const MainShell: React.FC = () => {
  const { isLoading, settings } = useAppStore();
  const palette = useThemePalette(settings.themeMode);
  const t = useT(settings.language);
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<MainTab>('home');

  if (isLoading) {
    return (
      <View style={[styles.center, { backgroundColor: palette.bg }]}>
        <ActivityIndicator size="large" color={palette.primary} />
      </View>
    );
  }

  if (!settings.onboardingCompleted) {
    return (
      <>
        <StatusBar style={palette.isDark ? 'light' : 'dark'} />
        <OnboardingScreen />
      </>
    );
  }

  const renderScreen = () => {
    switch (activeTab) {
      case 'home':
        return <HomeScreen />;
      case 'ledger':
        return <LedgerScreen />;
      case 'groups':
        return <GroupsScreen />;
      case 'loans':
        return <LoansScreen />;
      case 'insights':
        return <InsightsScreen />;
    }
  };

  const tabTitles: Record<MainTab, string> = {
    home: t.appName,
    ledger: t.ledger.title,
    groups: t.groups.title,
    loans: t.loans.title,
    insights: t.insights.title,
  };

  return (
    <AppLockGate>
      <StatusBar style={palette.isDark ? 'light' : 'dark'} />
      <View style={[styles.shell, { backgroundColor: palette.bg }]}>
        {Platform.OS === 'ios' ? (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <View
              style={[
                styles.ambientOrbTop,
                { backgroundColor: palette.isDark ? 'rgba(20,184,166,0.16)' : 'rgba(15,118,110,0.12)' },
              ]}
            />
            <View
              style={[
                styles.ambientOrbBottom,
                { backgroundColor: palette.isDark ? 'rgba(59,130,246,0.14)' : 'rgba(59,130,246,0.10)' },
              ]}
            />
          </View>
        ) : null}

        <GlassSurface
          palette={palette}
          variant="bar"
          style={[
            styles.header,
            {
              paddingTop: Math.max(insets.top, 12) + 6,
              borderBottomColor: palette.border,
            },
          ]}
        >
          <Text style={[styles.headerTitle, { color: palette.text }]} numberOfLines={1}>
            {tabTitles[activeTab]}
          </Text>
        </GlassSurface>

        <View style={styles.body}>{renderScreen()}</View>

        <View
          style={[
            Platform.OS === 'ios' ? styles.floatingTabWrap : undefined,
            { paddingBottom: Math.max(insets.bottom, Platform.OS === 'ios' ? 8 : 4) },
          ]}
        >
          <GlassSurface
            palette={palette}
            variant={Platform.OS === 'ios' ? 'pill' : 'bar'}
            interactive
            style={[
              styles.tabBar,
              Platform.OS === 'ios' ? styles.iosFloatingTabBar : { borderTopColor: palette.border },
            ]}
          >
            {(['home', 'ledger', 'groups', 'loans', 'insights'] as MainTab[]).map((tab) => {
              const focused = activeTab === tab;
              return (
                <Pressable
                  key={tab}
                  onPress={() => setActiveTab(tab)}
                  style={styles.tabItem}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: focused }}
                >
                  <Ionicons
                    name={TAB_ICONS[tab]}
                    size={21}
                    color={focused ? palette.primary : palette.textMuted}
                  />
                  <Text
                    style={[
                      styles.tabLabel,
                      { color: focused ? palette.primary : palette.textMuted, fontWeight: focused ? '700' : '500' },
                    ]}
                    numberOfLines={1}
                  >
                    {t.tabs[tab]}
                  </Text>
                </Pressable>
              );
            })}
          </GlassSurface>
        </View>
      </View>
    </AppLockGate>
  );
};

export default function App() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <MainShell />
      </AppProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  shell: { flex: 1 },
  header: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: { ...TYPOGRAPHY.pageTitle },
  body: { flex: 1 },
  floatingTabWrap: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.xs,
  },
  iosFloatingTabBar: {
    borderRadius: 28,
    paddingVertical: 10,
    ...CARD_SHADOW,
  },
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingVertical: 8,
  },
  ambientOrbTop: {
    position: 'absolute',
    top: -60,
    right: -40,
    width: 240,
    height: 240,
    borderRadius: 120,
  },
  ambientOrbBottom: {
    position: 'absolute',
    bottom: 40,
    left: -60,
    width: 260,
    height: 260,
    borderRadius: 130,
  },
  tabItem: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
  tabLabel: { fontSize: 11 },
});
