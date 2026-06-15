import { View, Text, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, radius, spacing, typography } from '../lib/theme';

export function GamificationHeader({
  balancePoints,
  totalPoints,
  streakDays,
  badge,
  milestonesDone,
  milestonesTotal,
}: {
  balancePoints: number;
  totalPoints: number;
  streakDays: number;
  badge: string;
  milestonesDone: number;
  milestonesTotal: number;
}) {
  const { t } = useTranslation();
  const pct = Math.min(100, Math.round((milestonesDone / Math.max(1, milestonesTotal)) * 100));
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Stat label={t('gamification.balance')} value={`${balancePoints}`} />
        <Stat label={t('gamification.total')} value={`${totalPoints}`} />
        <Stat label={t('gamification.streak')} value={t('gamification.streakDays', { days: streakDays })} />
        <Stat label={t('gamification.badge')} value={badge} />
      </View>
      <View style={styles.progressBg}>
        <View style={[styles.progressFill, { width: `${pct}%` }]} />
      </View>
      <Text style={styles.progressLabel}>
        {t('gamification.milestones', { done: milestonesDone, total: milestonesTotal })}
      </Text>
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.primaryLight,
    borderRadius: radius.xl,
    padding: spacing.lg,
    gap: spacing.md,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  statLabel: { color: colors.inkMuted, fontSize: typography.sizes.xs },
  statValue: {
    color: colors.primaryDark,
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.bold,
  },
  progressBg: {
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: '#fff',
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: colors.primary, borderRadius: radius.pill },
  progressLabel: { color: colors.inkMuted, fontSize: typography.sizes.xs },
});
