import { Ionicons } from '@expo/vector-icons';
import * as LocalAuthentication from 'expo-local-authentication';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, AppStateStatus, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useT } from '../i18n/translations';
import { useAppStore } from '../store/AppContext';
import { useThemePalette } from '../theme/tokens';
import { SystemLockIcon, SystemLockIconKind, resolveLockIconKind } from './SystemLockIcon';
import { GlassSurface } from './GlassSurface';

export const AppLockGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { settings, updateSettings } = useAppStore();
  const palette = useThemePalette(settings.themeMode);
  const t = useT(settings.language);

  const [unlocked, setUnlocked] = useState(!settings.appLockEnabled);
  const [appState, setAppState] = useState<AppStateStatus>((AppState.currentState as AppStateStatus) || 'active');
  const [error, setError] = useState('');
  const [noDeviceLock, setNoDeviceLock] = useState(false);
  const [biometricLabel, setBiometricLabel] = useState<string>(t.lock.unlockBiometric);
  const [lockIconKind, setLockIconKind] = useState<SystemLockIconKind>('passcode');

  const appStateRef = useRef<AppStateStatus>((AppState.currentState as AppStateStatus) || 'active');
  const prevLockEnabledRef = useRef<boolean>(settings.appLockEnabled);
  const unlockedRef = useRef<boolean>(!settings.appLockEnabled);
  const isAuthenticatingRef = useRef<boolean>(false);
  const lastAuthTimestampRef = useRef<number>(0);
  const backgroundedAtRef = useRef<number | null>(null);

  useEffect(() => {
    unlockedRef.current = unlocked;
  }, [unlocked]);

  useEffect(() => {
    let mounted = true;
    void (async () => {
      try {
        const [types, enrolledLevel] = await Promise.all([
          LocalAuthentication.supportedAuthenticationTypesAsync(),
          LocalAuthentication.getEnrolledLevelAsync(),
        ]);
        if (!mounted) return;
        setNoDeviceLock(enrolledLevel === LocalAuthentication.SecurityLevel.NONE);

        const kind = resolveLockIconKind(types);
        setLockIconKind(kind);

        if (kind === 'face') {
          setBiometricLabel(Platform.OS === 'ios' ? t.lock.unlockFaceIos : t.lock.unlockFaceAndroid);
        } else if (kind === 'fingerprint') {
          setBiometricLabel(
            Platform.OS === 'ios' ? t.lock.unlockTouchIos : t.lock.unlockFingerprintAndroid
          );
        } else if (kind === 'iris') {
          setBiometricLabel(t.lock.unlockIris);
        } else {
          setBiometricLabel(t.lock.unlockPasscode);
        }
      } catch {
        if (mounted) {
          setBiometricLabel(t.lock.unlockDeviceLock);
          setLockIconKind('passcode');
        }
      }
    })();
    return () => {
      mounted = false;
    };
  }, [
    settings.appLockEnabled,
    t.lock.unlockDeviceLock,
    t.lock.unlockFaceAndroid,
    t.lock.unlockFaceIos,
    t.lock.unlockFingerprintAndroid,
    t.lock.unlockIris,
    t.lock.unlockPasscode,
    t.lock.unlockTouchIos,
  ]);

  const authenticateWithSystem = useCallback(
    async (forceAllowPasscodeFallback = false) => {
      if (isAuthenticatingRef.current || unlockedRef.current) return;
      if (Date.now() - lastAuthTimestampRef.current < 1200) return;

      isAuthenticatingRef.current = true;
      setError('');
      try {
        const [enrolledLevel, biometricEnrolled] = await Promise.all([
          LocalAuthentication.getEnrolledLevelAsync(),
          LocalAuthentication.isEnrolledAsync(),
        ]);

        if (enrolledLevel === LocalAuthentication.SecurityLevel.NONE) {
          setNoDeviceLock(true);
          setError(t.lock.noLockSetError);
          return;
        }
        setNoDeviceLock(false);

        const biometricOnly =
          !forceAllowPasscodeFallback &&
          settings.appLockMethod === 'biometric_only' &&
          biometricEnrolled;

        const result = await LocalAuthentication.authenticateAsync({
          promptMessage: t.lock.title,
          promptSubtitle: t.lock.subtitle,
          fallbackLabel: biometricOnly ? '' : t.lock.useDevicePasscode,
          disableDeviceFallback: biometricOnly,
        });

        if (result.success) {
          lastAuthTimestampRef.current = Date.now();
          backgroundedAtRef.current = null;
          unlockedRef.current = true;
          setUnlocked(true);
          setError('');
        } else if (result.error && result.error !== 'user_cancel' && result.error !== 'app_cancel') {
          setError(t.lock.authFailedError);
        }
      } catch {
        setError(t.lock.authStartError);
      } finally {
        isAuthenticatingRef.current = false;
      }
    },
    [
      settings.appLockMethod,
      t.lock.authFailedError,
      t.lock.authStartError,
      t.lock.noLockSetError,
      t.lock.subtitle,
      t.lock.title,
      t.lock.useDevicePasscode,
    ]
  );

  // Handle cold start & toggling appLockEnabled
  useEffect(() => {
    const wasEnabled = prevLockEnabledRef.current;
    prevLockEnabledRef.current = settings.appLockEnabled;

    if (!settings.appLockEnabled) {
      backgroundedAtRef.current = null;
      unlockedRef.current = true;
      setUnlocked(true);
      setError('');
      return;
    }

    // If user just enabled App Lock from Settings (false -> true), they already authenticated to turn it on.
    if (!wasEnabled && settings.appLockEnabled) {
      lastAuthTimestampRef.current = Date.now();
      unlockedRef.current = true;
      setUnlocked(true);
      return;
    }

    // Cold start with appLockEnabled === true
    if (!unlockedRef.current) {
      void authenticateWithSystem();
    }
  }, [settings.appLockEnabled, authenticateWithSystem]);

  // Manage background / inactive / foreground state transitions
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      const prevState = appStateRef.current;
      appStateRef.current = nextState;
      setAppState(nextState);

      if (!settings.appLockEnabled) return;

      if (nextState === 'background') {
        if (!isAuthenticatingRef.current && backgroundedAtRef.current === null) {
          backgroundedAtRef.current = Date.now();
        }
        if (settings.appLockTimeoutSeconds === 0 && !isAuthenticatingRef.current) {
          unlockedRef.current = false;
          setUnlocked(false);
        }
        return;
      }

      if (nextState === 'active' && (prevState === 'background' || prevState === 'inactive')) {
        let shouldLock = !unlockedRef.current;

        if (backgroundedAtRef.current !== null && !isAuthenticatingRef.current) {
          const elapsedSeconds = (Date.now() - backgroundedAtRef.current) / 1000;
          if (elapsedSeconds >= settings.appLockTimeoutSeconds) {
            shouldLock = true;
          }
          backgroundedAtRef.current = null;
        }

        if (shouldLock) {
          unlockedRef.current = false;
          setUnlocked(false);
          void authenticateWithSystem();
        }
      }
    });

    return () => sub.remove();
  }, [settings.appLockEnabled, settings.appLockTimeoutSeconds, authenticateWithSystem]);

  const showLockScreen = settings.appLockEnabled && !unlocked;
  const showPrivacyShield =
    settings.appLockEnabled &&
    settings.appLockPrivacyOverlay &&
    !showLockScreen &&
    !isAuthenticatingRef.current &&
    (appState === 'inactive' || appState === 'background');

  return (
    <View style={styles.root}>
      {children}

      {showPrivacyShield ? (
        <View style={[styles.overlay, { backgroundColor: palette.bg }]} pointerEvents="auto">
          <View style={[styles.lockCircle, { backgroundColor: palette.primarySoft }]}>
            <Ionicons name="shield-checkmark" size={34} color={palette.primary} />
          </View>
          <Text style={[styles.title, { color: palette.text }]}>{t.appName}</Text>
          <Text style={[styles.subtitle, { color: palette.textMuted }]}>
            {t.lock.protectedBySystemLock}
          </Text>
        </View>
      ) : null}

      {showLockScreen ? (
        <SafeAreaView
          style={[styles.overlay, { backgroundColor: palette.bg }]}
          edges={['top', 'bottom']}
          pointerEvents="auto"
        >
          <View style={[styles.lockCircle, { backgroundColor: palette.primarySoft }]}>
            <SystemLockIcon kind={lockIconKind} size={34} color={palette.primary} />
          </View>
          <Text style={[styles.title, { color: palette.text }]}>{t.lock.title}</Text>
          <Text style={[styles.subtitle, { color: palette.textMuted }]}>{t.lock.subtitle}</Text>

          {error ? <Text style={[styles.error, { color: palette.expense }]}>{error}</Text> : null}

          {Platform.OS === 'ios' ? (
            <GlassSurface
              palette={palette}
              variant="pill"
              interactive
              tintColor={palette.primary}
              style={styles.btn}
            >
              <Pressable
                onPress={() => void authenticateWithSystem(false)}
                style={styles.btnTouch}
                accessibilityRole="button"
              >
                <SystemLockIcon kind={lockIconKind} size={18} color="#FFFFFF" />
                <Text style={[styles.btnText, { color: '#FFFFFF' }]}>{biometricLabel}</Text>
              </Pressable>
            </GlassSurface>
          ) : (
            <Pressable
              onPress={() => void authenticateWithSystem(false)}
              style={[styles.btn, { backgroundColor: palette.primary, flexDirection: 'row', justifyContent: 'center', gap: 8 }]}
              accessibilityRole="button"
            >
              <SystemLockIcon kind={lockIconKind} size={18} color={palette.primaryText} />
              <Text style={[styles.btnText, { color: palette.primaryText }]}>{biometricLabel}</Text>
            </Pressable>
          )}

          {settings.appLockMethod === 'biometric_only' ? (
            <Pressable
              onPress={() => void authenticateWithSystem(true)}
              style={styles.secondaryBtn}
              accessibilityRole="button"
            >
              <Text style={[styles.secondaryText, { color: palette.primary }]}>
                {t.lock.useDevicePasscodeInstead}
              </Text>
            </Pressable>
          ) : null}

          {noDeviceLock ? (
            <View style={{ alignItems: 'center', marginTop: 12, gap: 8 }}>
              <Pressable
                onPress={() => void Linking.openSettings()}
                style={styles.secondaryBtn}
                accessibilityRole="button"
              >
                <Text style={[styles.secondaryText, { color: palette.primary }]}>
                  {t.lock.openDeviceSettings}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => void updateSettings({ appLockEnabled: false })}
                style={styles.secondaryBtn}
                accessibilityRole="button"
              >
                <Text style={[styles.secondaryText, { color: palette.textMuted }]}>
                  {t.lock.turnOffAppLock}
                </Text>
              </Pressable>
            </View>
          ) : null}
        </SafeAreaView>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 9999,
    elevation: 9999,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  lockCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: { fontSize: 22, fontWeight: '700', marginBottom: 6 },
  subtitle: { fontSize: 14, textAlign: 'center', marginBottom: 24 },
  error: { fontSize: 13, textAlign: 'center', marginBottom: 14, paddingHorizontal: 12 },
  btn: {
    width: '78%',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: 'center',
    marginTop: 4,
  },
  btnTouch: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  btnText: { fontSize: 15, fontWeight: '700' },
  secondaryBtn: { marginTop: 14, padding: 8 },
  secondaryText: { fontSize: 14, fontWeight: '600' },
});
