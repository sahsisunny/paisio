import { Ionicons } from '@expo/vector-icons';
import * as LocalAuthentication from 'expo-local-authentication';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, AppStateStatus, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useT } from '../i18n/translations';
import { hasPinConfigured, verifyPin } from '../storage/secure';
import { useAppStore } from '../store/AppContext';
import { useThemePalette } from '../theme/tokens';

export const AppLockGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { settings } = useAppStore();
  const palette = useThemePalette(settings.themeMode);
  const t = useT(settings.language);
  const [unlocked, setUnlocked] = useState(!settings.appLockEnabled);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [pinConfigured, setPinConfigured] = useState(false);
  const [biometricLabel, setBiometricLabel] = useState<string>(t.lock.unlockBiometric);
  const [biometricIcon, setBiometricIcon] = useState<'scan' | 'finger-print' | 'lock-closed'>('finger-print');
  const appStateRef = useRef<AppStateStatus>((AppState.currentState as AppStateStatus) || 'active');

  useEffect(() => {
    void (async () => {
      setPinConfigured(await hasPinConfigured());
      const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
      if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) {
        setBiometricLabel(Platform.OS === 'ios' ? 'Unlock with Face ID' : 'Unlock with Face Unlock');
        setBiometricIcon('scan');
      } else if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) {
        setBiometricLabel(Platform.OS === 'ios' ? 'Unlock with Touch ID' : 'Unlock with Fingerprint');
        setBiometricIcon('finger-print');
      }
    })();
  }, [settings.appLockEnabled, t.lock.unlockBiometric]);

  const tryBiometric = useCallback(async () => {
    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      if (!hasHardware || !enrolled) return;
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: t.lock.title,
        fallbackLabel: pinConfigured ? t.lock.enterPin : 'Use Passcode',
        disableDeviceFallback: false,
      });
      if (result.success) {
        setUnlocked(true);
        setError('');
      }
    } catch {
      // Fallback to PIN / retry
    }
  }, [pinConfigured, t.lock.enterPin, t.lock.title]);

  useEffect(() => {
    if (!settings.appLockEnabled) {
      setUnlocked(true);
      return;
    }
    if (!unlocked) {
      void tryBiometric();
    }
  }, [settings.appLockEnabled]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (
        settings.appLockEnabled &&
        appStateRef.current === 'active' &&
        nextState === 'background'
      ) {
        setUnlocked(false);
      }
      if (
        settings.appLockEnabled &&
        appStateRef.current.match(/inactive|background/) &&
        nextState === 'active'
      ) {
        void tryBiometric();
      }
      appStateRef.current = nextState;
    });
    return () => sub.remove();
  }, [settings.appLockEnabled, tryBiometric]);

  if (!settings.appLockEnabled || unlocked) {
    return <>{children}</>;
  }

  const handlePinSubmit = async () => {
    const ok = await verifyPin(pin);
    if (ok) {
      setUnlocked(true);
      setError('');
      setPin('');
    } else {
      setError(t.lock.wrongPin);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: palette.bg }]} edges={['top', 'bottom']}>
      <View style={[styles.lockCircle, { backgroundColor: palette.primarySoft }]}>
        <Ionicons name={biometricIcon} size={34} color={palette.primary} />
      </View>
      <Text style={[styles.title, { color: palette.text }]}>{t.lock.title}</Text>
      <Text style={[styles.subtitle, { color: palette.textMuted }]}>{t.lock.subtitle}</Text>

      <Pressable
        onPress={tryBiometric}
        style={[styles.btn, { backgroundColor: palette.primary, flexDirection: 'row', justifyContent: 'center', gap: 8 }]}
        accessibilityRole="button"
      >
        <Ionicons name={biometricIcon} size={18} color={palette.primaryText} />
        <Text style={[styles.btnText, { color: palette.primaryText }]}>{biometricLabel}</Text>
      </Pressable>

      {pinConfigured ? (
        <>
          <TextInput
            value={pin}
            onChangeText={setPin}
            placeholder={t.lock.enterPin}
            placeholderTextColor={palette.textMuted}
            keyboardType="number-pad"
            secureTextEntry
            maxLength={6}
            style={[
              styles.input,
              { backgroundColor: palette.surface, color: palette.text, borderColor: palette.border, marginTop: 18 },
            ]}
          />
          {error ? <Text style={[styles.error, { color: palette.expense }]}>{error}</Text> : null}
          <Pressable onPress={handlePinSubmit} style={styles.bioBtn} accessibilityRole="button">
            <Text style={[styles.bioText, { color: palette.primary }]}>{t.lock.unlock}</Text>
          </Pressable>
        </>
      ) : null}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  lockCircle: { width: 72, height: 72, borderRadius: 36, justifyContent: 'center', alignItems: 'center', marginBottom: 16 },
  title: { fontSize: 22, fontWeight: '700', marginBottom: 6 },
  subtitle: { fontSize: 14, textAlign: 'center', marginBottom: 24 },
  input: {
    width: '70%',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 18,
    textAlign: 'center',
    letterSpacing: 6,
    marginBottom: 12,
  },
  error: { fontSize: 13, marginBottom: 10 },
  btn: {
    width: '70%',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  btnText: { fontSize: 16, fontWeight: '700' },
  bioBtn: { marginTop: 18, padding: 8 },
  bioText: { fontSize: 14, fontWeight: '600' },
});

