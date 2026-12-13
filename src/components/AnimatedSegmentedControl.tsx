import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CARD_SHADOW, RADII, ThemePalette } from '../theme/tokens';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
}

interface AnimatedSegmentedControlProps<T extends string> {
  options: Array<SegmentOption<T>>;
  value: T;
  onChange: (next: T) => void;
  palette: ThemePalette;
  activeColor?: string;
  activeTextColor?: string;
  fontSize?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Reusable pill segmented control with a smooth spring-animated sliding thumb.
 */
export function AnimatedSegmentedControl<T extends string>({
  options,
  value,
  onChange,
  palette,
  activeColor,
  activeTextColor,
  fontSize = 13,
  style,
}: AnimatedSegmentedControlProps<T>) {
  const [trackWidth, setTrackWidth] = useState(0);
  const selectedIndex = Math.max(
    0,
    options.findIndex((o) => o.value === value)
  );
  const thumbAnim = useRef(new Animated.Value(selectedIndex)).current;

  useEffect(() => {
    Animated.spring(thumbAnim, {
      toValue: selectedIndex,
      useNativeDriver: true,
      stiffness: 280,
      damping: 26,
      mass: 0.9,
    }).start();
  }, [selectedIndex, thumbAnim]);

  const count = Math.max(1, options.length);
  const innerWidth = Math.max(0, trackWidth - 8);
  const segWidth = innerWidth / count;

  const translateX = thumbAnim.interpolate({
    inputRange: options.map((_, i) => i),
    outputRange: options.map((_, i) => i * segWidth),
    extrapolate: 'clamp',
  });

  const thumbBg = activeColor ?? palette.primary;
  const thumbFg = activeTextColor ?? palette.primaryText;

  const trackInner = (
    <>
      {segWidth > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.thumb,
            {
              width: segWidth,
              backgroundColor: thumbBg,
              transform: [{ translateX }],
            },
          ]}
        />
      ) : null}

      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => onChange(opt.value)}
            style={styles.segment}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
          >
            {opt.icon ? (
              <Ionicons
                name={opt.icon}
                size={15}
                color={active ? thumbFg : palette.textMuted}
              />
            ) : null}
            <Text
              numberOfLines={1}
              style={{
                color: active ? thumbFg : palette.textMuted,
                fontWeight: '700',
                fontSize,
              }}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </>
  );

  return (
    <View
      onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}
      style={[
        styles.track,
        { backgroundColor: palette.surfaceAlt, borderColor: palette.border },
        style,
      ]}
    >
      {trackInner}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    position: 'relative',
    borderRadius: RADII.pill,
    padding: 4,
    borderWidth: StyleSheet.hairlineWidth,
  },
  thumb: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 4,
    borderRadius: RADII.pill,
    ...CARD_SHADOW,
  },
  segment: {
    flex: 1,
    flexDirection: 'row',
    gap: 5,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
});

