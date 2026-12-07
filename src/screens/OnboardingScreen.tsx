import React from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GlassSurface } from '../components/GlassSurface';
import { useT } from '../i18n/translations';
import { useAppStore } from '../store/AppContext';
import { CARD_SHADOW, RADII, SPACING, useThemePalette } from '../theme/tokens';

export const OnboardingScreen: React.FC = () => {
  const { settings, updateSettings, completeOnboarding } = useAppStore();
  const palette = useThemePalette(settings.themeMode);
  const t = useT(settings.language);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: palette.bg }]} edges={['top', 'bottom']}>
      <View style={styles.topRow}>
        <Pressable
          onPress={() => updateSettings({ language: settings.language === 'en' ? 'hi' : 'en' })}
          style={[styles.langBtn, { borderColor: palette.border, backgroundColor: palette.surface }]}
        >
          <Text style={[styles.langText, { color: palette.primary }]}>
            {settings.language === 'en' ? 'हिन्दी' : 'English'}
          </Text>
        </Pressable>
      </View>

      <View style={styles.hero}>
        <View style={[styles.logoBadge, { backgroundColor: palette.primarySoft }]}>
          <Text style={styles.logoEmoji}>₹</Text>
        </View>
        <Text style={[styles.title, { color: palette.text }]}>{t.onboarding.welcome}</Text>
        <Text style={[styles.subtitle, { color: palette.textMuted }]}>{t.onboarding.subtitle}</Text>
      </View>

      <GlassSurface palette={palette} variant="card" style={styles.card}>
        <Text style={[styles.bullet, { color: palette.text }]}>✓  {t.onboarding.bullet1}</Text>
        <Text style={[styles.bullet, { color: palette.text }]}>✓  {t.onboarding.bullet2}</Text>
        <Text style={[styles.bullet, { color: palette.text }]}>✓  {t.onboarding.bullet3}</Text>
      </GlassSurface>

      <View style={styles.actions}>
        <Pressable
          onPress={() => completeOnboarding(true)}
          style={[styles.primaryBtn, { backgroundColor: palette.primary }]}
          accessibilityRole="button"
        >
          <Text style={[styles.primaryBtnText, { color: palette.primaryText }]}>
            {t.onboarding.startSample}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => completeOnboarding(false)}
          style={[
            styles.secondaryBtn,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
          accessibilityRole="button"
        >
          <Text style={[styles.secondaryBtnText, { color: palette.text }]}>
            {t.onboarding.startFresh}
          </Text>
        </Pressable>

        <Pressable onPress={() => void Linking.openURL('https://sunnysahsi.com')}>
          <Text style={{ color: palette.textMuted, fontSize: 12, textAlign: 'center', marginTop: 4 }}>
            Built by Sunny Sahsi · <Text style={{ color: palette.primary, fontWeight: '600' }}>sunnysahsi.com</Text>
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, padding: SPACING.xxl, justifyContent: 'space-between' },
  topRow: { alignItems: 'flex-end' },
  langBtn: { borderWidth: 1, borderRadius: RADII.pill, paddingHorizontal: 14, paddingVertical: 7 },
  langText: { fontSize: 13, fontWeight: '700' },
  hero: { alignItems: 'center', marginTop: SPACING.md },
  logoBadge: {
    width: 76,
    height: 76,
    borderRadius: RADII.xl,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  logoEmoji: { fontSize: 36, fontWeight: '800', color: '#0F766E' },
  title: { fontSize: 26, fontWeight: '800', textAlign: 'center', marginBottom: SPACING.sm, letterSpacing: -0.4 },
  subtitle: { fontSize: 15, textAlign: 'center', lineHeight: 22 },
  card: { borderRadius: RADII.lg, padding: SPACING.xl, gap: SPACING.md, ...CARD_SHADOW },
  bullet: { fontSize: 14, lineHeight: 21 },
  actions: { gap: SPACING.md, marginBottom: SPACING.md },
  primaryBtn: { borderRadius: RADII.md, paddingVertical: 16, alignItems: 'center' },
  primaryBtnText: { fontSize: 16, fontWeight: '700' },
  secondaryBtn: { borderRadius: RADII.md, paddingVertical: 15, alignItems: 'center', borderWidth: 1 },
  secondaryBtnText: { fontSize: 15, fontWeight: '600' },
});

