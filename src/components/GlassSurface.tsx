import { BlurView } from 'expo-blur';
import {
  GlassContainer,
  GlassStyle,
  GlassView,
  isGlassEffectAPIAvailable,
} from 'expo-glass-effect';
import React from 'react';
import { Platform, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { ThemePalette } from '../theme/tokens';

interface GlassSurfaceProps {
  palette: ThemePalette;
  variant?: 'card' | 'bar' | 'pill' | 'hero';
  glassStyle?: GlassStyle;
  interactive?: boolean;
  tintColor?: string;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

const useNativeLiquidGlass = Platform.OS === 'ios' && isGlassEffectAPIAvailable();

export function isNativeLiquidGlassAvailable(): boolean {
  return useNativeLiquidGlass;
}

/**
 * Groups sibling GlassSurface pills/buttons so iOS 26+ Liquid Glass can merge and morph
 * them together when they are close. Falls back to a plain View on older iOS & Android.
 */
export const GlassCluster: React.FC<{
  spacing?: number;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}> = ({ spacing = 8, style, children }) => {
  if (useNativeLiquidGlass) {
    return (
      <GlassContainer spacing={spacing} style={style}>
        {children}
      </GlassContainer>
    );
  }
  return <View style={style}>{children}</View>;
};

/**
 * Native iOS Liquid Glass surface (iOS 26+) with native UIVisualEffectView BlurView fallback
 * on earlier iOS versions. Following Apple HIG, glass is applied to navigation, floating pills,
 * sheets, and hero surfaces ('bar' | 'pill' | 'hero'), while standard 'card' content surfaces
 * stay crisp and opaque unless glassStyle is explicitly provided.
 */
export const GlassSurface: React.FC<GlassSurfaceProps> = ({
  palette,
  variant = 'card',
  glassStyle,
  interactive = false,
  tintColor,
  style,
  children,
}) => {
  const defaultRadius =
    variant === 'bar' ? 0 : variant === 'pill' ? 20 : variant === 'hero' ? 24 : 16;
  const shouldUseGlass = Platform.OS === 'ios' && (variant !== 'card' || glassStyle !== undefined);
  const resolvedGlassStyle: GlassStyle =
    glassStyle ?? (variant === 'hero' || variant === 'bar' ? 'regular' : 'clear');

  if (shouldUseGlass) {
    if (useNativeLiquidGlass) {
      return (
        <GlassView
          glassEffectStyle={resolvedGlassStyle}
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
          borderWidth: variant === 'bar' ? 0 : StyleSheet.hairlineWidth,
          borderColor: palette.border,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
};

