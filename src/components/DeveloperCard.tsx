import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { CARD_SHADOW, RADII, SPACING, ThemePalette } from '../theme/tokens';

const LINKS = [
  { label: 'Website', icon: 'globe-outline' as const, url: 'https://sunnysahsi.com' },
  { label: 'GitHub', icon: 'logo-github' as const, url: 'https://github.com/sahsisunny' },
  {
    label: 'LinkedIn',
    icon: 'logo-linkedin' as const,
    url: 'https://www.linkedin.com/in/sahsisunny/',
  },
  {
    label: 'Contact',
    icon: 'mail-outline' as const,
    url: 'mailto:sahsisunny@gmail.com?subject=Paisio%20App%20Support',
  },
];

export const DeveloperCard: React.FC<{ palette: ThemePalette }> = ({ palette }) => {
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: palette.surface, borderColor: palette.border, borderWidth: StyleSheet.hairlineWidth },
      ]}
    >
      {/* Compact Header */}
      <View style={styles.headerRow}>
        <View style={[styles.avatar, { backgroundColor: palette.primarySoft }]}>
          <Text style={[styles.avatarText, { color: palette.primary }]}>SS</Text>
        </View>
        <View style={styles.info}>
          <View style={styles.nameRow}>
            <Text style={[styles.name, { color: palette.text }]}>Sunny Sahsi</Text>
            <MaterialCommunityIcons name="check-decagram" size={15} color={palette.primary} />
          </View>
          <Text style={[styles.role, { color: palette.textMuted }]}>
            Full Stack & Systems Engineer
          </Text>
        </View>
      </View>

      <Text style={[styles.bio, { color: palette.textMuted }]}>
        Creator of Paisio — offline-first expense, group split & loan manager built with Expo and
        SQLite.
      </Text>

      <View style={[styles.divider, { backgroundColor: palette.border }]} />

      {/* Minimal Action Row */}
      <View style={styles.linksRow}>
        {LINKS.map((item) => (
          <Pressable
            key={item.label}
            onPress={() => void Linking.openURL(item.url).catch(() => { })}
            style={[
              styles.linkChip,
              { backgroundColor: palette.surfaceAlt, borderColor: palette.border },
            ]}
          >
            <Ionicons name={item.icon} size={14} color={palette.primary} />
            <Text style={[styles.linkText, { color: palette.text }]}>{item.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: RADII.lg,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    ...CARD_SHADOW,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 15,
    fontWeight: '800',
  },
  info: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  name: {
    fontSize: 15,
    fontWeight: '700',
  },
  role: {
    fontSize: 12,
    marginTop: 1,
  },
  bio: {
    fontSize: 12,
    lineHeight: 17,
    marginTop: SPACING.sm,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: SPACING.sm,
  },
  linksRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  linkChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  linkText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
