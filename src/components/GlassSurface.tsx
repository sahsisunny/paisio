import { BlurView } from 'expo-blur';
import { GlassView, isGlassEffectAPIAvailable } from 'expo-glass-effect';
import React from 'react';
import { Platform, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { ThemePalette } from '../theme/tokens';

interface GlassSurfaceProps {
  palette: ThemePalette;
  variant?: 'card' | 'bar' | 'pill' | 'hero';
  interactive?: boolean;
  tintColor?: string;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

const useNativeLiquidGlass = Platform.OS === 'ios' && isGlassEffectAPIAvailable();

/**
 * Native iOS Liquid Glass surface (iOS 26+) with native UIVisualEffectView BlurView fallback
 * on earlier iOS versions, and crisp surface cards on Android.
 */
export const GlassSurface: React.FC<GlassSurfaceProps> = ({
  palette,
  variant = 'card',
  interactive = false,
  tintColor,
  style,
  children,
}) => {
  const defaultRadius =
    variant === 'bar' ? 0 : variant === 'pill' ? 20 : variant === 'hero' ? 24 : 16;

  if (Platform.OS === 'ios') {
    if (useNativeLiquidGlass) {
      return (
        <GlassView
          glassEffectStyle={variant === 'hero' ? 'regular' : 'clear'}
          isInteractive={interactive}
          tintColor={tintColor}
          colorScheme={palette.isDark ? 'dark' : 'light'}
          style={[
            {
              borderRadius: defaultRadius,
              overflow: 'hidden',
            },
            style,
          ]}
        >
          {children}
        </GlassView>
      );
    }

    return (
      <BlurView
        intensity={variant === 'bar' ? 80 : 60}
        tint={palette.isDark ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'}
        style={[
          {
            borderRadius: defaultRadius,
            overflow: 'hidden',
            borderWidth: variant === 'bar' ? 0 : StyleSheet.hairlineWidth,
            borderColor: palette.glassBorder,
            backgroundColor: tintColor ?? palette.glassBg,
          },
          style,
        ]}
      >
        {children}
      </BlurView>
    );
  }

  return (
    <View
      style={[
        {
          borderRadius: defaultRadius,
          backgroundColor: tintColor ?? palette.surface,
          borderWidth: variant === 'bar' ? 0 : 1,
          borderColor: palette.border,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
};

