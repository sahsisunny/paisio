import { Ionicons } from '@expo/vector-icons';
import * as Notifications from 'expo-notifications';
import React from 'react';
import { Image, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GlassSurface } from '../components/GlassSurface';
import { useT } from '../i18n/translations';
import { useAppStore } from '../store/AppContext';
import { CARD_SHADOW, RADII, SPACING, useThemePalette } from '../theme/tokens';

const APP_ICON = require('../../assets/icon.png');

export const OnboardingScreen: React.FC = () => {
  const { settings, updateSettings, completeOnboarding } = useAppStore();
  const palette = useThemePalette(settings.themeMode);
  const t = useT(settings.language);

  const handleGetStarted = async () => {
    if (Platform.OS !== 'web') {
      try {
        const { status } = await Notifications.getPermissionsAsync();
        if (status !== 'granted') {
          await Notifications.requestPermissionsAsync({
            ios: { allowAlert: true, allowBadge: true, allowSound: true },
          });
        }
      } catch {
        // Non-blocking if notifications are unavailable
      }
    }
    await completeOnboarding();
  };

  const features = [
    {
      icon: 'layers-outline' as const,
      color: palette.primary,
      bg: palette.primarySoft,
      text: t.onboarding.bullet1,
    },
    {
      icon: 'shield-checkmark-outline' as const,
      color: palette.income,
      bg: palette.incomeSoft,
      text: t.onboarding.bullet2,
    },
    {
      icon: 'download-outline' as const,
      color: '#2563EB',
      bg: palette.surfaceAlt,
      text: t.onboarding.bullet3,
    },
  ];

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: palette.bg }]} edges={['top', 'bottom']}>
      {/* Top Bar */}
      <View style={styles.topRow}>
        <View style={[styles.badgePill, { backgroundColor: palette.primarySoft }]}>
          <Ionicons name="lock-closed" size={12} color={palette.primary} />
          <Text style={[styles.badgeText, { color: palette.primary }]}>100% OFFLINE</Text>
        </View>
        <Pressable
          onPress={() => updateSettings({ language: settings.language === 'en' ? 'hi' : 'en' })}
          style={[styles.langBtn, { borderColor: palette.border, backgroundColor: palette.surface }]}
        >
          <Ionicons name="globe-outline" size={14} color={palette.primary} />
          <Text style={[styles.langText, { color: palette.primary }]}>
            {settings.language === 'en' ? 'हिन्दी' : 'English'}
          </Text>
        </Pressable>
      </View>

      {/* Hero with Real App Icon */}
      <View style={styles.hero}>
        <View style={[styles.iconFrame, { borderColor: palette.border, backgroundColor: palette.surface }]}>
          <Image source={APP_ICON} style={styles.appIcon} resizeMode="cover" />
        </View>
        <Text style={[styles.title, { color: palette.text }]}>{t.onboarding.welcome}</Text>
        <Text style={[styles.subtitle, { color: palette.textMuted }]}>{t.onboarding.subtitle}</Text>
      </View>

      {/* Modern Feature Highlights */}
      <GlassSurface palette={palette} variant="card" style={styles.card}>
        {features.map((item, idx) => (
          <View
            key={idx}
            style={[
              styles.featureRow,
              idx < features.length - 1 && {
                borderBottomWidth: StyleSheet.hairlineWidth,
                borderBottomColor: palette.border,
                paddingBottom: SPACING.md,
              },
            ]}
          >
            <View style={[styles.featureIconBox, { backgroundColor: item.bg }]}>
              <Ionicons name={item.icon} size={18} color={item.color} />
            </View>
            <Text style={[styles.featureText, { color: palette.text }]}>{item.text}</Text>
          </View>
        ))}
      </GlassSurface>

      {/* Primary Action & Attribution */}
      <View style={styles.actions}>
        <Pressable
          onPress={() => void handleGetStarted()}
          style={[styles.primaryBtn, { backgroundColor: palette.primary }]}
          accessibilityRole="button"
        >
          <Text style={[styles.primaryBtnText, { color: palette.primaryText }]}>
            {t.onboarding.getStarted}
          </Text>
          <Ionicons name="arrow-forward" size={18} color={palette.primaryText} />
        </Pressable>

        <Pressable onPress={() => void Linking.openURL('https://sunnysahsi.com')}>
          <Text style={{ color: palette.textMuted, fontSize: 12, textAlign: 'center', marginTop: 4 }}>
            Built by Sunny Sahsi ·{' '}
            <Text style={{ color: palette.primary, fontWeight: '600' }}>sunnysahsi.com</Text>
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.lg,
    justifyContent: 'space-between',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.pill,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  langBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: RADII.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  langText: {
    fontSize: 13,
    fontWeight: '700',
  },
  hero: {
    alignItems: 'center',
    paddingHorizontal: SPACING.sm,
  },
  iconFrame: {
    width: 92,
    height: 92,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: SPACING.lg,
    ...CARD_SHADOW,
  },
  appIcon: {
    width: '100%',
    height: '100%',
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: SPACING.sm,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
  },
  card: {
    borderRadius: RADII.lg,
    padding: SPACING.lg,
    gap: SPACING.md,
    ...CARD_SHADOW,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  featureIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '500',
  },
  actions: {
    gap: SPACING.md,
    marginBottom: SPACING.sm,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: RADII.lg,
    paddingVertical: 16,
    ...CARD_SHADOW,
  },
  primaryBtnText: {
    fontSize: 16,
    fontWeight: '700',
  },
});
