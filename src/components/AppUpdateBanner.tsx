import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import React, { useEffect, useState } from 'react';
import { Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { getSetting, setSetting } from '../storage/database';
import { CARD_SHADOW, CONTROLS, SPACING, ThemePalette } from '../theme/tokens';
import { GlassSurface } from './GlassSurface';

const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.sunnysahsi.paisio';
const WEBSITE_URL = 'https://paisio.sunnysahsi.com';
const LATEST_RELEASE_API = 'https://api.github.com/repos/sahsisunny/paisio/releases/latest';
const DISMISSED_KEY = 'dismissed_update_version';

function parseSemver(raw: string): [number, number, number] | null {
  const cleaned = raw.trim().replace(/^v/i, '').split('-')[0];
  const parts = cleaned.split('.').map((n) => parseInt(n, 10));
  if (parts.length < 2 || parts.some((n) => Number.isNaN(n))) return null;
  return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0];
}

export function isNewerVersion(latest: string, current: string): boolean {
  const a = parseSemver(latest);
  const b = parseSemver(current);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i += 1) {
    if (a[i] > b[i]) return true;
    if (a[i] < b[i]) return false;
  }
  return false;
}

interface AppUpdateBannerProps {
  palette: ThemePalette;
}

/**
 * Non-blocking, offline-safe update banner that checks the latest GitHub release
 * and directs the user to Google Play (Android) or the Paisio website when a newer version is live.
 */
export const AppUpdateBanner: React.FC<AppUpdateBannerProps> = ({ palette }) => {
  const [availableVersion, setAvailableVersion] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    const currentVersion = Constants.expoConfig?.version ?? '1.2.0';
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);

    (async () => {
      try {
        const [res, dismissed] = await Promise.all([
          fetch(LATEST_RELEASE_API, {
            headers: { Accept: 'application/vnd.github+json' },
            signal: controller.signal,
          }),
          getSetting(DISMISSED_KEY),
        ]);
        if (!mounted || !res.ok) return;
        const data = (await res.json()) as { tag_name?: string };
        const tag = data.tag_name?.trim();
        if (!tag) return;
        if (dismissed === tag) return;
        if (isNewerVersion(tag, currentVersion)) {
          setAvailableVersion(tag);
        }
      } catch {
        // Offline or network error: fail silently without blocking the app
      } finally {
        clearTimeout(timer);
      }
    })();

    return () => {
      mounted = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, []);

  if (!availableVersion) return null;

  const handleUpdate = () => {
    const url = Platform.OS === 'android' ? PLAY_STORE_URL : WEBSITE_URL;
    void Linking.openURL(url);
  };

  const handleDismiss = () => {
    const ver = availableVersion;
    setAvailableVersion(null);
    void setSetting(DISMISSED_KEY, ver);
  };

  return (
    <GlassSurface
      palette={palette}
      variant="card"
      style={[
        styles.banner,
        { backgroundColor: palette.primarySoft, borderColor: palette.primary },
      ]}
    >
      <View style={styles.left}>
        <View style={[styles.iconWrap, { backgroundColor: palette.primary }]}>
          <Ionicons name="arrow-up-circle-outline" size={18} color={palette.primaryText} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: palette.text, fontWeight: '700', fontSize: 13 }}>
            Update Available · {availableVersion}
          </Text>
          <Text style={{ color: palette.textMuted, fontSize: 11, marginTop: 1 }}>
            A newer version of Paisio is ready on Google Play.
          </Text>
        </View>
      </View>

      <View style={styles.actions}>
        <Pressable
          onPress={handleUpdate}
          style={[styles.updateBtn, { backgroundColor: palette.primary }]}
        >
          <Text style={{ color: palette.primaryText, fontSize: 12, fontWeight: '700' }}>
            Update
          </Text>
        </Pressable>
        <Pressable onPress={handleDismiss} hitSlop={8}>
          <Ionicons name="close" size={18} color={palette.textMuted} />
        </Pressable>
      </View>
    </GlassSurface>
  );
};

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: CONTROLS.cardRadius,
    borderWidth: 1,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    gap: SPACING.sm,
    ...CARD_SHADOW,
  },
  left: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  updateBtn: {
    height: 32,
    paddingHorizontal: 12,
    borderRadius: CONTROLS.smallButtonRadius,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

