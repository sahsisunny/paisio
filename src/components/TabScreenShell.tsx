import { useFocusEffect } from 'expo-router';
import React, { useCallback, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppStore } from '../store/AppContext';
import { SPACING, useThemePalette } from '../theme/tokens';
import { isReduceMotionPreferred } from '../utils/motion';
import { GlassSurface } from './GlassSurface';

export const TabScreenShell: React.FC<{
  title: string;
  children: React.ReactNode;
}> = ({ title, children }) => {
  const { settings } = useAppStore();
  const palette = useThemePalette(settings.themeMode);
  const insets = useSafeAreaInsets();
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const slideAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const hasMountedRef = useRef(false);

  useFocusEffect(
    useCallback(() => {
      if (isReduceMotionPreferred()) {
        fadeAnim.setValue(1);
        slideAnim.setValue(0);
        scaleAnim.setValue(1);
        return;
      }

      if (!hasMountedRef.current) {
        hasMountedRef.current = true;
      } else {
        const anim = Animated.parallel([
          Animated.timing(fadeAnim, {
            toValue: 1,
            duration: 240,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.spring(slideAnim, {
            toValue: 0,
            stiffness: 280,
            damping: 24,
            mass: 0.85,
            useNativeDriver: true,
          }),
          Animated.spring(scaleAnim, {
            toValue: 1,
            stiffness: 280,
            damping: 24,
            mass: 0.85,
            useNativeDriver: true,
          }),
        ]);
        anim.start();

        return () => {
          anim.stop();
          // Pre-stage inactive tab on blur so there is no flash when switching back
          fadeAnim.setValue(0.2);
          slideAnim.setValue(16);
          scaleAnim.setValue(0.985);
        };
      }

      return () => {
        fadeAnim.setValue(0.2);
        slideAnim.setValue(16);
        scaleAnim.setValue(0.985);
      };
    }, [fadeAnim, slideAnim, scaleAnim])
  );

  const headerStyle = [
    styles.header,
    {
      paddingTop: Math.max(insets.top, 12) + 8,
      borderBottomColor: palette.border,
    },
  ];

  const headerContent = (
    <Text style={[styles.headerTitle, { color: palette.text }]} numberOfLines={1}>
      {title}
    </Text>
  );

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      {Platform.OS === 'ios' ? (
        <GlassSurface palette={palette} variant="bar" style={headerStyle}>
          {headerContent}
        </GlassSurface>
      ) : (
        <View style={[...headerStyle, { backgroundColor: palette.bg }]}>
          {headerContent}
        </View>
      )}

      <Animated.View
        style={[
          styles.body,
          {
            opacity: fadeAnim,
            transform: [{ translateY: slideAnim }, { scale: scaleAnim }],
          },
        ]}
      >
        {children}
      </Animated.View>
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
