import { View, Text, StyleSheet } from 'react-native';
import { colors, radius, spacing, typography } from '../lib/theme';

type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const TONES: Record<Tone, { bg: string; fg: string; dot: string }> = {
  success: { bg: '#DCFCE7', fg: '#166534', dot: '#22C55E' },
  warning: { bg: '#FEF3C7', fg: '#92400E', dot: '#F59E0B' },
  danger: { bg: '#FEE2E2', fg: '#991B1B', dot: '#EF4444' },
  info: { bg: colors.primaryLight, fg: colors.primaryDark, dot: colors.primary },
  neutral: { bg: colors.surfaceAlt, fg: colors.inkMuted, dot: colors.inkSubtle },
};

/**
 * Compact rounded pill — status badge ("Active Shift", "Optional", etc).
 * Optional dot indicator (default off for neutral, on for the rest).
 */
export function Pill({
  text,
  tone = 'info',
  dot,
}: {
  text: string;
  tone?: Tone;
  dot?: boolean;
}) {
  const t = TONES[tone];
  const showDot = dot ?? tone !== 'neutral';
  return (
    <View style={[styles.wrap, { backgroundColor: t.bg }]}>
      {showDot && <View style={[styles.dot, { backgroundColor: t.dot }]} />}
      <Text style={[styles.text, { color: t.fg }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    alignSelf: 'flex-start',
  },
  dot: { width: 7, height: 7, borderRadius: 4 },
  text: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.semibold,
    letterSpacing: 0.3,
  },
});
