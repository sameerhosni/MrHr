import { View, Text, StyleSheet } from 'react-native';
import { colors, radius, spacing, typography } from '../lib/theme';

/**
 * Linear progress bar with optional percentage label.
 * Used on multi-step onboarding screens (Fingerprint Setup, Voice Setup, etc.).
 */
export function StepProgress({
  pct,
  showLabel = true,
}: {
  pct: number; // 0..100
  showLabel?: boolean;
}) {
  const v = Math.max(0, Math.min(100, pct));
  return (
    <View style={styles.wrap}>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${v}%` }]} />
      </View>
      {showLabel && <Text style={styles.label}>{Math.round(v)}%</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs, paddingHorizontal: spacing.xl },
  track: {
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceSunken,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
  },
  label: {
    fontSize: typography.sizes.xs,
    color: colors.inkMuted,
    fontWeight: typography.weights.semibold,
    textAlign: 'right',
  },
});
