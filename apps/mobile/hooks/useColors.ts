import { useColorScheme } from 'react-native';
import { colors as uiColors } from '@availo/ui-tokens';

const colors = {
  light: {
    text: '#0f172a',
    tint: '#2A3EB1',

    background: '#F6F7FB',
    foreground: '#0F172A',

    card: '#FFFFFF',
    cardForeground: '#0F172A',

    primary: '#2A3EB1',
    primaryForeground: '#ffffff',

    secondary: '#E2E6F0',
    secondaryForeground: '#1E293B',

    muted: '#F6F7FB',
    mutedForeground: '#94A3B8',

    accent: '#4F5FD8',
    accentForeground: '#ffffff',

    destructive: '#DC2626',
    destructiveForeground: '#ffffff',

    success: '#16A34A',
    successForeground: '#ffffff',

    warning: '#F59E0B',
    warningForeground: '#ffffff',

    border: '#E2E6F0',
    input: '#E2E6F0',
  },

  dark: {
    text: '#f8fafc',
    tint: '#60a5fa',

    background: '#0f172a',
    foreground: '#f8fafc',

    card: '#1e293b',
    cardForeground: '#f8fafc',

    primary: '#3b82f6',
    primaryForeground: '#ffffff',

    secondary: '#334155',
    secondaryForeground: '#e2e8f0',

    muted: '#1e293b',
    mutedForeground: '#94a3b8',

    accent: '#60a5fa',
    accentForeground: '#ffffff',

    destructive: '#ef4444',
    destructiveForeground: '#ffffff',

    success: '#22c55e',
    successForeground: '#ffffff',

    warning: '#f59e0b',
    warningForeground: '#ffffff',

    border: '#334155',
    input: '#334155',
  },

  radius: 12,
};

/**
 * Returns the design tokens for the current color scheme.
 *
 * The returned object contains all color tokens for the active palette
 * plus scheme-independent values like `radius`.
 *
 * Falls back to the light palette when no dark key is defined.
 */
export function useColors() {
  const scheme = useColorScheme();
  const palette = scheme === 'dark' ? colors.dark : colors.light;
  return { ...palette, radius: colors.radius };
}
