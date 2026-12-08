import { useColorScheme } from 'react-native';

export interface ThemePalette {
  isDark: boolean;
  bg: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  textMuted: string;
  primary: string;
  primarySoft: string;
  primaryText: string;
  income: string;
  incomeSoft: string;
  expense: string;
  expenseSoft: string;
  warning: string;
  warningSoft: string;
  tabBar: string;
  glassBg: string;
  glassBorder: string;
}

export const LIGHT_PALETTE: ThemePalette = {
  isDark: false,
  bg: '#EFF4F8',
  surface: '#FFFFFF',
  surfaceAlt: '#E2E8F0',
  border: '#CBD5E1',
  text: '#0F172A',
  textMuted: '#64748B',
  primary: '#0F766E',
  primarySoft: '#CCFBF1',
  primaryText: '#FFFFFF',
  income: '#059669',
  incomeSoft: '#D1FAE5',
  expense: '#E11D48',
  expenseSoft: '#FFE4E6',
  warning: '#D97706',
  warningSoft: '#FEF3C7',
  tabBar: '#FFFFFF',
  glassBg: 'rgba(255, 255, 255, 0.68)',
  glassBorder: 'rgba(255, 255, 255, 0.75)',
};

export const DARK_PALETTE: ThemePalette = {
  isDark: true,
  bg: '#090D16',
  surface: '#111827',
  surfaceAlt: '#1E293B',
  border: '#1F2937',
  text: '#F8FAFC',
  textMuted: '#94A3B8',
  primary: '#14B8A6',
  primarySoft: '#134E4A',
  primaryText: '#042F2E',
  income: '#34D399',
  incomeSoft: '#064E3B',
  expense: '#FB7185',
  expenseSoft: '#4C0519',
  warning: '#FBBF24',
  warningSoft: '#451A03',
  tabBar: '#111827',
  glassBg: 'rgba(20, 28, 46, 0.65)',
  glassBorder: 'rgba(255, 255, 255, 0.14)',
};

export function useThemePalette(mode: 'system' | 'light' | 'dark'): ThemePalette {
  const sys = useColorScheme();
  const useDark = mode === 'dark' || (mode === 'system' && sys === 'dark');
  return useDark ? DARK_PALETTE : LIGHT_PALETTE;
}

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const RADII = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  pill: 999,
} as const;

/**
 * Unified roundness & dimension tokens for buttons, inputs, chips, and containers.
 */
export const CONTROLS = {
  buttonRadius: RADII.md,       // 14 - primary & secondary CTA buttons
  smallButtonRadius: RADII.sm,  // 10 - compact inline / row action buttons
  inputRadius: RADII.md,        // 14 - all text inputs & search / quick-add bars
  chipRadius: RADII.pill,       // 999 - filter chips, option pills, tags
  cardRadius: RADII.lg,         // 18 - standard cards
  modalRadius: RADII.xl,        // 24 - modal cards & bottom sheets
  iconBoxRadius: RADII.sm,      // 10 - icon badges & avatar tiles
  buttonHeight: 48,
  smallButtonHeight: 34,
  inputHeight: 46,
  chipHeight: 32,
} as const;

export const TYPOGRAPHY = {
  heroValue: { fontSize: 32, fontWeight: '800' as const, letterSpacing: -0.6 },
  pageTitle: { fontSize: 20, fontWeight: '800' as const, letterSpacing: -0.3 },
  sectionTitle: { fontSize: 16, fontWeight: '700' as const, letterSpacing: -0.2 },
  cardTitle: { fontSize: 15, fontWeight: '600' as const },
  body: { fontSize: 14, fontWeight: '400' as const, lineHeight: 20 },
  caption: { fontSize: 12, fontWeight: '500' as const },
  micro: { fontSize: 11, fontWeight: '600' as const },
} as const;

export const CARD_SHADOW = {
  shadowColor: '#0F172A',
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.06,
  shadowRadius: 12,
  elevation: 2,
} as const;

