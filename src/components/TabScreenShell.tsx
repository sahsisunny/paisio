import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppStore } from '../store/AppContext';
import { SPACING, useThemePalette } from '../theme/tokens';

export const TabScreenShell: React.FC<{
  title: string;
  children: React.ReactNode;
}> = ({ title, children }) => {
  const { settings } = useAppStore();
  const palette = useThemePalette(settings.themeMode);
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      <View
        style={[
          styles.header,
          {
            backgroundColor: palette.bg,
            paddingTop: Math.max(insets.top, 12) + 8,
            borderBottomColor: palette.border,
          },
        ]}
      >
        <Text style={[styles.headerTitle, { color: palette.text }]} numberOfLines={1}>
          {title}
        </Text>
      </View>

      <View style={styles.body}>{children}</View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  body: { flex: 1 },
});
