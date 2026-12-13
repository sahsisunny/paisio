import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CARD_SHADOW, RADII, SPACING, ThemePalette } from '../theme/tokens';
import { GlassCluster, GlassSurface } from './GlassSurface';

export interface FloatingActionItem {
  key: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  onPress: () => void;
}

interface FloatingActionPillProps {
  actions?: FloatingActionItem[];
  onPress?: () => void;
  accessibilityLabel?: string;
  palette: ThemePalette;
  backgroundColor?: string;
}

/**
 * Circular `+` floating action button that expands into a floating speed-dial list
 * of addable items (Expense, Income, Transfer, etc.) above the native tab bar.
 */
export const FloatingActionPill: React.FC<FloatingActionPillProps> = ({
  actions,
  onPress,
  accessibilityLabel = 'Add',
  palette,
  backgroundColor,
}) => {
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const anim = useRef(new Animated.Value(0)).current;

  const bg = backgroundColor ?? palette.primary;
  const bottomOffset = Platform.OS === 'ios' ? insets.bottom + 12 : Math.max(insets.bottom, 16);

  useEffect(() => {
    Animated.spring(anim, {
      toValue: open ? 1 : 0,
      useNativeDriver: true,
      stiffness: 320,
      damping: 26,
      mass: 0.85,
    }).start();
  }, [open, anim]);

  const handleMainPress = () => {
    if (actions && actions.length > 0) {
      setOpen((prev) => !prev);
    } else if (onPress) {
      onPress();
    }
  };

  const rotateDeg = anim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '45deg'],
  });

  const menuTranslateY = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [16, 0],
  });

  const renderMainButton = () => {
    const iconColor = Platform.OS === 'ios' ? palette.text : '#FFFFFF';
    const iconEl = (
      <Animated.View style={{ transform: [{ rotate: rotateDeg }] }}>
        <Ionicons name="add" size={26} color={iconColor} />
      </Animated.View>
    );

    if (Platform.OS === 'ios') {
      return (
        <GlassSurface
          palette={palette}
          variant="pill"
          interactive
          style={[styles.fabCircle, CARD_SHADOW]}
        >
          <Pressable
            onPress={handleMainPress}
            style={styles.fabTouch}
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel}
            accessibilityState={{ expanded: open }}
          >
            {iconEl}
          </Pressable>
        </GlassSurface>
      );
    }

    return (
      <Pressable
        onPress={handleMainPress}
        android_ripple={{ color: 'rgba(255, 255, 255, 0.24)', borderless: false }}
        style={[
          styles.fabCircle,
          styles.fabTouch,
          styles.androidFab,
          { backgroundColor: bg },
          CARD_SHADOW,
        ]}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ expanded: open }}
      >
        {iconEl}
      </Pressable>
    );
  };

  return (
    <>
      {open ? (
        <Pressable
          style={styles.backdrop}
          onPress={() => setOpen(false)}
          accessibilityLabel="Close menu"
        />
      ) : null}

      <GlassCluster spacing={10} style={[styles.wrap, { bottom: bottomOffset }]} >
        {open && actions && actions.length > 0 ? (
          <Animated.View
            style={[
              styles.menuStack,
              {
                opacity: anim,
                transform: [{ translateY: menuTranslateY }],
              },
            ]}
            pointerEvents="box-none"
          >
            {actions.map((item) => {
              const cleanLabel = item.label.replace(/^\+\s*/, '');
              const inner = (
                <Pressable
                  onPress={() => {
                    setOpen(false);
                    item.onPress();
                  }}
                  style={styles.menuItemInner}
                  accessibilityRole="button"
                  accessibilityLabel={cleanLabel}
                >
                  <View style={[styles.itemIconBadge, { backgroundColor: item.color }]}>
                    <Ionicons name={item.icon} size={16} color="#FFFFFF" />
                  </View>
                  <Text style={[styles.menuItemLabel, { color: palette.text }]}>{cleanLabel}</Text>
                </Pressable>
              );

              if (Platform.OS === 'ios') {
                return (
                  <GlassSurface
                    key={item.key}
                    palette={palette}
                    variant="pill"
                    interactive
                    style={[styles.menuItemPill, CARD_SHADOW]}
                  >
                    {inner}
                  </GlassSurface>
                );
              }

              return (
                <View
                  key={item.key}
                  style={[
                    styles.menuItemPill,
                    {
                      backgroundColor: palette.surface,
                      borderWidth: 1,
                      borderColor: palette.border,
                    },
                    CARD_SHADOW,
                  ]}
                >
                  {inner}
                </View>
              );
            })}
          </Animated.View>
        ) : null}

        {renderMainButton()}
      </GlassCluster>
    </>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.22)',
    zIndex: 19,
  },
  wrap: {
    position: 'absolute',
    right: SPACING.lg,
    alignItems: 'flex-end',
    zIndex: 20,
  },
  menuStack: {
    alignItems: 'flex-end',
    gap: 10,
    marginBottom: 12,
  },
  menuItemPill: {
    borderRadius: RADII.pill,
  },
  menuItemInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 8,
    paddingRight: 16,
    paddingVertical: 8,
  },
  itemIconBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    justifyContent: 'center',
    alignItems: 'center',
  },
  menuItemLabel: {
    fontSize: 14,
    fontWeight: '700',
  },
  fabCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
  },
  androidFab: {
    borderRadius: 16,
    elevation: 6,
    overflow: 'hidden',
  },
  fabTouch: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
