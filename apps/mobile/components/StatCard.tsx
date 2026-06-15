import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing, typography } from '../lib/theme';

/**
 * Three-up small stat card — used on Active Shift to show
 * Points earned · Total check-ins · Total points.
 */
export function StatCard({
  icon,
  iconColor = colors.primary,
  value,
  label,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  iconColor?: string;
  value: string | number;
  label: string;
}) {
  return (
    <View style={styles.card}>
      <Ionicons name={icon} size={20} color={iconColor} />
      <Text style={styles.value}>{value}</Text>
      <Text style={styles.label} numberOfLines={2}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: radius.lg,
    padding: spacing.md,
    alignItems: 'center',
    gap: 4,
    shadowColor: '#0F172A',
    shadowOpacity: 0.04,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  value: {
    fontSize: typography.sizes.xxl,
    fontWeight: typography.weights.bold,
    color: colors.ink,
  },
  label: {
    fontSize: typography.sizes.xs,
    color: colors.inkMuted,
    textAlign: 'center',
  },
});
