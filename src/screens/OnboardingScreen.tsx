import { Ionicons } from '@expo/vector-icons';
import * as Notifications from 'expo-notifications';
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GlassSurface } from '../components/GlassSurface';
import { parseMoneyInput } from '../domain/money';
import { AccountType } from '../domain/types';
import { useT } from '../i18n/translations';
import { OnboardingSetupInput, useAppStore } from '../store/AppContext';
import { CARD_SHADOW, RADII, SPACING, useThemePalette } from '../theme/tokens';

const APP_ICON = require('../../assets/icon.png');

const ACCOUNT_TYPE_OPTIONS: Array<{ type: AccountType; label: string; icon: keyof typeof Ionicons.glyphMap }> = [
  { type: 'bank', label: 'Bank', icon: 'business-outline' },
  { type: 'cash', label: 'Cash', icon: 'cash-outline' },
  { type: 'upi_wallet', label: 'UPI', icon: 'phone-portrait-outline' },
  { type: 'credit_card', label: 'Card', icon: 'card-outline' },
];

export const OnboardingScreen: React.FC = () => {
  const { settings, updateSettings, completeOnboarding } = useAppStore();
  const palette = useThemePalette(settings.themeMode);
  const t = useT(settings.language);

  const [step, setStep] = useState<'welcome' | 'setup'>('welcome');
  const [userName, setUserName] = useState('');
  const [accountType, setAccountType] = useState<AccountType>('bank');
  const [accountName, setAccountName] = useState('HDFC Bank');
  const [openingBalanceStr, setOpeningBalanceStr] = useState('0');

  // Welcome entrance & ambient animations
  const iconScale = useRef(new Animated.Value(0.75)).current;
  const iconOpacity = useRef(new Animated.Value(0)).current;
  const iconFloat = useRef(new Animated.Value(0)).current;
  const haloScale = useRef(new Animated.Value(1)).current;
  const haloOpacity = useRef(new Animated.Value(0.35)).current;
  const titleAnim = useRef(new Animated.Value(0)).current;
  const cardAnim = useRef(new Animated.Value(0)).current;
  const featureAnims = useRef([
    new Animated.Value(0),
    new Animated.Value(0),
    new Animated.Value(0),
  ]).current;
  const ctaAnim = useRef(new Animated.Value(0)).current;
  const ctaPressScale = useRef(new Animated.Value(1)).current;
  const orbFloat = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (step !== 'welcome') return;

    iconScale.setValue(0.75);
    iconOpacity.setValue(0);
    titleAnim.setValue(0);
    cardAnim.setValue(0);
    featureAnims.forEach((a) => a.setValue(0));
    ctaAnim.setValue(0);

    Animated.parallel([
      Animated.spring(iconScale, {
        toValue: 1,
        tension: 65,
        friction: 8,
        useNativeDriver: true,
      }),
      Animated.timing(iconOpacity, {
        toValue: 1,
        duration: 420,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(titleAnim, {
        toValue: 1,
        duration: 480,
        delay: 120,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(cardAnim, {
        toValue: 1,
        duration: 460,
        delay: 200,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.stagger(
        90,
        featureAnims.map((anim, i) =>
          Animated.timing(anim, {
            toValue: 1,
            duration: 380,
            delay: 240 + i * 10,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          })
        )
      ),
      Animated.timing(ctaAnim, {
        toValue: 1,
        duration: 440,
        delay: 460,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();

    const floatLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(iconFloat, {
          toValue: -5,
          duration: 2200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(iconFloat, {
          toValue: 5,
          duration: 2200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    const haloLoop = Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.timing(haloScale, {
            toValue: 1.18,
            duration: 1800,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(haloOpacity, {
            toValue: 0.08,
            duration: 1800,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ]),
        Animated.parallel([
          Animated.timing(haloScale, {
            toValue: 1,
            duration: 1800,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(haloOpacity, {
            toValue: 0.35,
            duration: 1800,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ]),
      ])
    );

    const orbLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(orbFloat, {
          toValue: 1,
          duration: 3600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(orbFloat, {
          toValue: 0,
          duration: 3600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    floatLoop.start();
    haloLoop.start();
    orbLoop.start();

    return () => {
      floatLoop.stop();
      haloLoop.stop();
      orbLoop.stop();
    };
  }, [step, cardAnim, ctaAnim, featureAnims, haloOpacity, haloScale, iconFloat, iconOpacity, iconScale, orbFloat, titleAnim]);

  const requestNotificationPermission = async () => {
    if (Platform.OS === 'web') return;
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
  };

  const handleFinishSetup = async (skipCustom = false) => {
    await requestNotificationPermission();
    if (skipCustom) {
      await completeOnboarding();
      return;
    }
    const parsedBal = parseMoneyInput(openingBalanceStr) ?? 0;
    const setup: OnboardingSetupInput = {
      userName: userName.trim() || undefined,
      accountName: accountName.trim() || 'Bank Account',
      accountType,
      openingBalanceMinor: accountType === 'credit_card' ? -Math.abs(parsedBal) : parsedBal,
      currency: settings.displayCurrency ?? 'INR',
    };
    await completeOnboarding(setup);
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

  if (step === 'setup') {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: palette.bg }]} edges={['top', 'bottom']}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.topRow}>
            <Pressable
              onPress={() => setStep('welcome')}
              style={[styles.langBtn, { borderColor: palette.border, backgroundColor: palette.surface }]}
            >
              <Ionicons name="arrow-back" size={16} color={palette.text} />
              <Text style={[styles.langText, { color: palette.text }]}>Back</Text>
            </Pressable>
            <View style={[styles.badgePill, { backgroundColor: palette.primarySoft }]}>
              <Text style={[styles.badgeText, { color: palette.primary }]}>STEP 2 OF 2</Text>
            </View>
          </View>

          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingVertical: SPACING.lg, gap: SPACING.md }}
            showsVerticalScrollIndicator={false}
          >
            <View style={{ marginBottom: SPACING.xs }}>
              <Text style={[styles.setupTitle, { color: palette.text }]}>Set up your account</Text>
              <Text style={[styles.setupSub, { color: palette.textMuted }]}>
                Create your primary account first so your balances, quick-add entries, and group splits are ready right away.
              </Text>
            </View>

            <GlassSurface palette={palette} variant="card" style={styles.card}>
              <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>Your Name (optional)</Text>
              <TextInput
                value={userName}
                onChangeText={setUserName}
                placeholder="e.g. Sunny (used to identify you in Groups)"
                placeholderTextColor={palette.textMuted}
                style={[
                  styles.input,
                  { color: palette.text, borderColor: palette.border, backgroundColor: palette.surface },
                ]}
              />

              <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>Account Type</Text>
              <View style={styles.typeRow}>
                {ACCOUNT_TYPE_OPTIONS.map((opt) => {
                  const active = accountType === opt.type;
                  return (
                    <Pressable
                      key={opt.type}
                      onPress={() => {
                        setAccountType(opt.type);
                        if (opt.type === 'cash' && accountName === 'HDFC Bank') setAccountName('Cash Wallet');
                        else if (opt.type === 'upi_wallet' && accountName === 'HDFC Bank') setAccountName('UPI Wallet');
                        else if (opt.type === 'credit_card' && accountName === 'HDFC Bank') setAccountName('Credit Card');
                      }}
                      style={[
                        styles.typeChip,
                        {
                          backgroundColor: active ? palette.primary : palette.surfaceAlt,
                          borderColor: active ? palette.primary : palette.border,
                        },
                      ]}
                    >
                      <Ionicons
                        name={opt.icon}
                        size={14}
                        color={active ? palette.primaryText : palette.text}
                      />
                      <Text
                        style={{
                          color: active ? palette.primaryText : palette.text,
                          fontSize: 12,
                          fontWeight: '700',
                        }}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>Account Name</Text>
              <TextInput
                value={accountName}
                onChangeText={setAccountName}
                placeholder="e.g. HDFC Bank, SBI, Cash Wallet"
                placeholderTextColor={palette.textMuted}
                style={[
                  styles.input,
                  { color: palette.text, borderColor: palette.border, backgroundColor: palette.surface },
                ]}
              />

              <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>
                Opening Balance (₹)
              </Text>
              <TextInput
                value={openingBalanceStr}
                onChangeText={setOpeningBalanceStr}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={palette.textMuted}
                style={[
                  styles.input,
                  {
                    color: palette.text,
                    borderColor: palette.border,
                    backgroundColor: palette.surface,
                    marginBottom: 0,
                  },
                ]}
              />
            </GlassSurface>
          </ScrollView>

          <View style={styles.actions}>
            <Pressable
              onPress={() => void handleFinishSetup(false)}
              style={[styles.primaryBtn, { backgroundColor: palette.primary }]}
              accessibilityRole="button"
            >
              <Text style={[styles.primaryBtnText, { color: palette.primaryText }]}>
                Create Account & Continue
              </Text>
              <Ionicons name="checkmark" size={18} color={palette.primaryText} />
            </Pressable>

            <Pressable onPress={() => void handleFinishSetup(true)} style={{ paddingVertical: 6 }}>
              <Text style={{ color: palette.textMuted, fontSize: 13, fontWeight: '600', textAlign: 'center' }}>
                Skip & use default accounts
              </Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: palette.bg }]} edges={['top', 'bottom']}>
      {/* Ambient background orbs */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.orbTop,
          {
            backgroundColor: palette.primarySoft,
            transform: [
              {
                translateY: orbFloat.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-10, 14],
                }),
              },
              {
                scale: orbFloat.interpolate({
                  inputRange: [0, 1],
                  outputRange: [1, 1.08],
                }),
              },
            ],
          },
        ]}
      />
      <Animated.View
        pointerEvents="none"
        style={[
          styles.orbBottom,
          {
            backgroundColor: palette.incomeSoft,
            transform: [
              {
                translateY: orbFloat.interpolate({
                  inputRange: [0, 1],
                  outputRange: [12, -12],
                }),
              },
            ],
          },
        ]}
      />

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

      {/* Hero with Animated App Icon & Halo */}
      <View style={styles.hero}>
        <View style={styles.iconStage}>
          <Animated.View
            style={[
              styles.iconHalo,
              {
                borderColor: palette.primary,
                opacity: haloOpacity,
                transform: [{ scale: haloScale }],
              },
            ]}
          />
          <Animated.View
            style={[
              styles.iconFrame,
              {
                borderColor: palette.border,
                backgroundColor: palette.surface,
                opacity: iconOpacity,
                transform: [{ scale: iconScale }, { translateY: iconFloat }],
              },
            ]}
          >
            <Image source={APP_ICON} style={styles.appIcon} resizeMode="cover" />
          </Animated.View>
        </View>
        <Animated.View
          style={{
            alignItems: 'center',
            opacity: titleAnim,
            transform: [
              {
                translateY: titleAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [14, 0],
                }),
              },
            ],
          }}
        >
          <Text style={[styles.title, { color: palette.text }]}>{t.onboarding.welcome}</Text>
          <Text style={[styles.subtitle, { color: palette.textMuted }]}>{t.onboarding.subtitle}</Text>
        </Animated.View>
      </View>

      {/* Modern 3-Card Bento Highlights */}
      <Animated.View
        style={[
          styles.bentoRow,
          {
            opacity: cardAnim,
            transform: [
              {
                translateY: cardAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [18, 0],
                }),
              },
            ],
          },
        ]}
      >
        {features.map((item, idx) => (
          <Animated.View
            key={idx}
            style={{
              flex: 1,
              opacity: featureAnims[idx],
              transform: [
                {
                  translateY: featureAnims[idx].interpolate({
                    inputRange: [0, 1],
                    outputRange: [14, 0],
                  }),
                },
              ],
            }}
          >
            <GlassSurface palette={palette} variant="card" style={styles.bentoCard}>
              <View style={[styles.featureIconBox, { backgroundColor: item.bg }]}>
                <Ionicons name={item.icon} size={20} color={item.color} />
              </View>
              <Text style={[styles.bentoLabel, { color: palette.text }]} numberOfLines={2}>
                {item.text}
              </Text>
            </GlassSurface>
          </Animated.View>
        ))}
      </Animated.View>

      {/* Primary Action & Attribution */}
      <Animated.View
        style={[
          styles.actions,
          {
            opacity: ctaAnim,
            transform: [
              {
                translateY: ctaAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [16, 0],
                }),
              },
            ],
          },
        ]}
      >
        <Animated.View style={{ transform: [{ scale: ctaPressScale }] }}>
          <Pressable
            onPress={() => setStep('setup')}
            onPressIn={() => {
              Animated.spring(ctaPressScale, {
                toValue: 0.97,
                useNativeDriver: true,
              }).start();
            }}
            onPressOut={() => {
              Animated.spring(ctaPressScale, {
                toValue: 1,
                friction: 5,
                useNativeDriver: true,
              }).start();
            }}
            style={[styles.primaryBtn, { backgroundColor: palette.primary }]}
            accessibilityRole="button"
          >
            <Text style={[styles.primaryBtnText, { color: palette.primaryText }]}>
              {t.onboarding.getStarted}
            </Text>
            <Ionicons name="arrow-forward" size={18} color={palette.primaryText} />
          </Pressable>
        </Animated.View>

        <Pressable onPress={() => void Linking.openURL('https://paisio.sunnysahsi.com')}>
          <Text style={{ color: palette.textMuted, fontSize: 12, textAlign: 'center', marginTop: 4 }}>
            Built by Sunny Sahsi ·{' '}
            <Text style={{ color: palette.primary, fontWeight: '600' }}>paisio.sunnysahsi.com</Text>
          </Text>
        </Pressable>
      </Animated.View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.lg,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  orbTop: {
    position: 'absolute',
    top: -60,
    right: -70,
    width: 240,
    height: 240,
    borderRadius: 120,
    opacity: 0.55,
  },
  orbBottom: {
    position: 'absolute',
    bottom: -80,
    left: -70,
    width: 220,
    height: 220,
    borderRadius: 110,
    opacity: 0.45,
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
  iconStage: {
    width: 112,
    height: 112,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.md,
  },
  iconHalo: {
    position: 'absolute',
    width: 102,
    height: 102,
    borderRadius: 28,
    borderWidth: 2,
  },
  iconFrame: {
    width: 92,
    height: 92,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    ...CARD_SHADOW,
  },
  appIcon: {
    width: '100%',
    height: '100%',
  },
  title: {
    fontSize: 32,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: SPACING.sm,
    letterSpacing: -0.7,
  },
  subtitle: {
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
    maxWidth: 280,
  },
  bentoRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  bentoCard: {
    borderRadius: RADII.lg,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.sm,
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    minHeight: 108,
    ...CARD_SHADOW,
  },
  bentoLabel: {
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 16,
  },
  setupTitle: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.4,
    marginBottom: 4,
  },
  setupSub: {
    fontSize: 14,
    lineHeight: 20,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 4,
  },
  input: {
    borderWidth: 1,
    borderRadius: RADII.sm,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 15,
    marginBottom: 8,
  },
  typeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  typeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: RADII.pill,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  card: {
    borderRadius: RADII.lg,
    padding: SPACING.lg,
    gap: SPACING.xs,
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
    gap: SPACING.sm,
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
