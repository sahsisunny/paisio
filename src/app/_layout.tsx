import { Slot } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppLockGate } from '../components/AppLockGate';
import { OnboardingScreen } from '../screens/OnboardingScreen';
import { AppProvider, useAppStore } from '../store/AppContext';
import { useThemePalette } from '../theme/tokens';
import { registerPaisioAndroidWidgets } from '../widgets/widgetTaskHandler';

registerPaisioAndroidWidgets();

const RootGate: React.FC = () => {
  const { isLoading, settings } = useAppStore();
  const palette = useThemePalette(settings.themeMode);

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: palette.bg }}>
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

  return (
    <AppLockGate>
      <StatusBar style={palette.isDark ? 'light' : 'dark'} />
      <Slot />
    </AppLockGate>
  );
};

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <RootGate />
      </AppProvider>
    </SafeAreaProvider>
  );
}

