export const colors = {
  primary: '#2A3EB1',
  primaryDark: '#1E2C85',
  primaryLight: '#E3E7FA',
  accent: '#4F5FD8',

  success: '#16A34A',
  warning: '#F59E0B',
  danger: '#DC2626',

  ink: '#0F172A',
  inkMuted: '#475569',
  inkSubtle: '#94A3B8',

  surface: '#FFFFFF',
  surfaceAlt: '#F6F7FB',
  surfaceSunken: '#EEF1FA',
  border: '#E2E6F0',
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const typography = {
  fontFamily: 'Inter',
  sizes: {
    xs: 12,
    sm: 14,
    md: 16,
    lg: 18,
    xl: 22,
    xxl: 28,
    display: 34,
  },
  weights: {
    regular: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
  },
} as const;

export const shadow = {
  card: {
    shadowColor: '#0F172A',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
} as const;
