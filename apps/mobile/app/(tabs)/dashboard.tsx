import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { colors, radius, shadow, spacing, typography } from '../../lib/theme';
import { api } from '../../lib/api';
import { useApp } from '../../context/AppContext';

type AttendanceItem = {
  _id: string;
  checkInAt: string;
  checkOutAt: string | null;
  durationMinutes: number | null;
  onTime: boolean | null;
  shiftId: string | null;
  pointsEarned: number;
  flagged: boolean;
};

type ActiveAttendance = {
  _id: string;
  checkInAt: string;
  checkOutAt?: string | null;
  shiftId?: string | null;
};

type ShiftSummary = {
  _id: string;
  name: string;
  startTime: string;
  endTime: string;
};

type ScheduledShiftSummary = {
  _id: string;
  name: string;
  date: string;
  startTime: string;
  endTime: string;
};

type DashboardSummary = {
  pointsThisMonth: number;
  totalPoints: number;
  defaultShift: ShiftSummary | null;
  activeShift: ShiftSummary | null;
  scheduledShifts: ScheduledShiftSummary[];
};

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function startOfDay(date: Date) {
  const value = new Date(date);
  value.setHours(0, 0, 0, 0);
  return value;
}

function daysAgo(count: number) {
  const value = startOfDay(new Date());
  value.setDate(value.getDate() - count);
  return value;
}

function isSameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();
}

function formatShiftTime(value?: string | null) {
  if (!value) return '--';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
}

export default function Dashboard() {
  const { t } = useTranslation();
  const { user, homeState, currentShift, refreshActiveShift, refreshMilestones } = useApp();

  const { data: activeData, refetch: refetchActive } = useQuery({
    queryKey: ['active'],
    queryFn: () => api<{ attendance: ActiveAttendance | null }>('/api/attendance/active'),
  });

  const { data: historyData, refetch: refetchHistory } = useQuery({
    queryKey: ['attendance-history'],
    queryFn: () => api<{ items: AttendanceItem[] }>('/api/attendance/history'),
  });

  const { data: summaryData, refetch: refetchSummary } = useQuery({
    queryKey: ['dashboard-me'],
    queryFn: () => api<DashboardSummary>('/api/dashboard/me'),
  });

  useFocusEffect(
    React.useCallback(() => {
      void refreshActiveShift();
      void refreshMilestones();
      void refetchActive();
      void refetchHistory();
      void refetchSummary();
    }, [refetchActive, refetchHistory, refetchSummary, refreshActiveShift, refreshMilestones]),
  );

  const history = historyData?.items ?? [];
  const activeAttendance = activeData?.attendance ?? null;
  const todayAttendance = history.find((item) => isSameDay(new Date(item.checkInAt), new Date()));
  const hasCheckedOut = !!todayAttendance?.checkOutAt || (homeState === 'after_checkout' && !currentShift);
  const isActive = !!activeAttendance && !activeAttendance.checkOutAt;
  const statusLabel = isActive
    ? t('dashboard.checkedIn')
    : hasCheckedOut
      ? t('dashboard.checkedOut')
      : t('dashboard.notCheckedIn');

  const elapsed = useMemo(() => {
    const startedAt = activeAttendance?.checkInAt ?? (homeState === 'active_shift' ? currentShift?.startTime : null);
    if (!startedAt || hasCheckedOut) return { hours: 0, minutes: 0, totalMinutes: 0 };
    const diffMinutes = Math.max(0, Math.floor((Date.now() - new Date(startedAt).getTime()) / 60_000));
    return {
      hours: Math.floor(diffMinutes / 60),
      minutes: diffMinutes % 60,
      totalMinutes: diffMinutes,
    };
  }, [activeAttendance?.checkInAt, currentShift?.startTime, hasCheckedOut, homeState]);

  const fallbackPointsThisMonth = useMemo(() => {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    return history
      .filter((item) => new Date(item.checkInAt) >= monthStart)
      .reduce((sum, item) => sum + (item.pointsEarned ?? 0), 0);
  }, [history]);
  const pointsThisMonth = summaryData?.pointsThisMonth ?? fallbackPointsThisMonth;

  const onTimeRate = useMemo(() => {
    const completed = history.filter((item) => item.checkOutAt);
    if (completed.length === 0) return 0;
    const onTime = completed.filter((item) => item.onTime === true).length;
    return Math.round((onTime / completed.length) * 100);
  }, [history]);

  const last7Days = useMemo(() => {
    return Array.from({ length: 7 }, (_, index) => {
      const date = daysAgo(6 - index);
      const item = history.find((entry) => isSameDay(new Date(entry.checkInAt), date));
      const status = item?.onTime === true ? 'onTime' : item?.onTime === false ? 'late' : 'none';
      return {
        day: DAY_LABELS[date.getDay()],
        status,
      };
    });
  }, [history]);

  const progress = isActive
    ? Math.min(elapsed.totalMinutes / 480, 1)
    : hasCheckedOut
      ? 1
      : 0;

  const nextScheduledShift = summaryData?.scheduledShifts?.[0] ?? null;
  const displayShift = isActive
    ? summaryData?.activeShift ?? summaryData?.defaultShift ?? null
    : nextScheduledShift ?? summaryData?.defaultShift ?? null;
  const shiftName = displayShift?.name ?? currentShift?.name ?? t('dashboard.noShift');
  const shiftTime = displayShift
    ? `${formatShiftTime(displayShift.startTime)} – ${formatShiftTime(displayShift.endTime)}`
    : currentShift
      ? `${formatShiftTime(currentShift.startTime)} – ${formatShiftTime(currentShift.endTime)}`
      : '--';

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={styles.headerTitleRow}>
            <Text style={styles.title}>{t('dashboard.title')}</Text>
            <View style={styles.onlineHalo}>
              <View style={styles.onlineDot} />
            </View>
          </View>
          <View style={styles.roleBadge}>
            <Text style={styles.roleBadgeText}>{t(`home.role.${user?.role ?? 'employee'}`)}</Text>
          </View>
        </View>

        <SectionTitle icon="pulse-outline" label={t('dashboard.liveOverview')} />
        <View style={styles.overviewCard}>
          <View style={styles.shiftRow}>
            <View style={styles.shiftTextBlock}>
              <Text style={styles.shiftName}>{shiftName}</Text>
              <Text style={styles.shiftTime}>{shiftTime}</Text>
            </View>
            <View style={styles.statusBadge}>
              <Text style={styles.statusBadgeText}>{statusLabel}</Text>
            </View>
          </View>
          <View style={styles.elapsedRow}>
            <Ionicons name="time-outline" size={20} color={colors.primary} />
            <Text style={styles.elapsedText}>
              {elapsed.hours}h {String(elapsed.minutes).padStart(2, '0')}m
            </Text>
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${Math.max(3, Math.round(progress * 100))}%` }]} />
          </View>
        </View>

        <SectionTitle icon="trending-up-outline" label={t('dashboard.myPerformance')} />
        <View style={styles.statsRow}>
          <MetricCard
            icon="trophy-outline"
            iconBg="#FEF3C7"
            iconColor="#F59E0B"
            value={String(pointsThisMonth)}
            label={t('dashboard.pointsThisMonth')}
          />
          <MetricCard
            icon="fire"
            iconBg="#FED7AA"
            iconColor="#F97316"
            value={String(user?.currentStreak ?? 0)}
            label={t('dashboard.currentStreak')}
            subLabel={t('dashboard.streakDays', { days: user?.currentStreak ?? 0 })}
          />
          <MetricCard
            icon="clock-check-outline"
            iconBg="#DBEAFE"
            iconColor="#2563EB"
            value={`${onTimeRate}%`}
            label={t('dashboard.onTimeRate')}
          />
        </View>

        <View style={styles.chartCard}>
          <Text style={styles.chartTitle}>{t('dashboard.last7Days')}</Text>
          <View style={styles.chartRow}>
            {last7Days.map((item, index) => (
              <View key={`${item.day}-${index}`} style={styles.chartColumn}>
                <View style={styles.barSlot}>
                  <View style={[
                    styles.bar,
                    item.status === 'onTime' && styles.barGreen,
                    item.status === 'late' && styles.barOrange,
                    item.status === 'none' && styles.barRed,
                    { height: item.status === 'none' ? 12 : item.status === 'late' ? 44 : 72 },
                  ]} />
                </View>
                <Text style={styles.dayLabel}>{item.day}</Text>
              </View>
            ))}
          </View>
        </View>

        <SectionTitle icon="chatbubble-outline" label={t('dashboard.scheduledSummaries')} color="#10B981" />
        <View style={styles.summaryCard}>
          <View style={styles.whatsappIcon}>
            <Ionicons name="chatbubble-outline" size={24} color="#10B981" />
          </View>
          <View style={styles.summaryTextBlock}>
            <Text style={styles.summaryTitle}>{t('dashboard.comingSoon')}</Text>
            <Text style={styles.summaryBody}>{t('dashboard.comingSoonBody')}</Text>
          </View>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

function SectionTitle({ icon, label, color = colors.primary }: { icon: keyof typeof Ionicons.glyphMap; label: string; color?: string }) {
  return (
    <View style={styles.sectionTitleRow}>
      <Ionicons name={icon} size={18} color={color} />
      <Text style={styles.sectionTitle}>{label}</Text>
    </View>
  );
}

function MetricCard({
  icon,
  iconBg,
  iconColor,
  value,
  label,
  subLabel,
}: {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  iconBg: string;
  iconColor: string;
  value: string;
  label: string;
  subLabel?: string;
}) {
  return (
    <View style={styles.metricCard}>
      <View style={[styles.metricIcon, { backgroundColor: iconBg }]}>
        <MaterialCommunityIcons name={icon} size={22} color={iconColor} />
      </View>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
      {subLabel ? <Text style={styles.metricSubLabel}>{subLabel}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.surfaceAlt,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: 96,
    gap: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: {
    color: colors.ink,
    fontSize: 30,
    fontWeight: '800',
  },
  onlineHalo: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#BFEDE3',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -4,
  },
  onlineDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: '#10B981',
  },
  roleBadge: {
    backgroundColor: '#EEF2F7',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    marginTop: 3,
  },
  roleBadgeText: {
    color: colors.ink,
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.semibold,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  sectionTitle: {
    color: colors.ink,
    fontSize: typography.sizes.md,
    fontWeight: '800',
  },
  overviewCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.lg,
    gap: spacing.md,
    ...shadow.card,
  },
  shiftRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  shiftTextBlock: {
    flex: 1,
  },
  shiftName: {
    color: colors.ink,
    fontSize: typography.sizes.lg,
    fontWeight: '800',
  },
  shiftTime: {
    color: colors.inkMuted,
    fontSize: typography.sizes.sm,
    marginTop: 3,
  },
  statusBadge: {
    borderWidth: 1,
    borderColor: '#D7E2F5',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
  },
  statusBadgeText: {
    color: '#0B1B3B',
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.semibold,
  },
  elapsedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  elapsedText: {
    color: colors.ink,
    fontSize: 24,
    fontWeight: '800',
  },
  progressTrack: {
    height: 7,
    borderRadius: radius.pill,
    backgroundColor: '#E8EEF8',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
  },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  metricCard: {
    flex: 1,
    minHeight: 138,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  metricIcon: {
    width: 37,
    height: 37,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  metricValue: {
    color: colors.ink,
    fontSize: 24,
    fontWeight: '800',
  },
  metricLabel: {
    color: colors.inkMuted,
    fontSize: typography.sizes.xs,
    lineHeight: 17,
    marginTop: 2,
  },
  metricSubLabel: {
    color: colors.inkMuted,
    fontSize: typography.sizes.xs,
    lineHeight: 16,
    marginTop: 2,
  },
  chartCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.lg,
    ...shadow.card,
  },
  chartTitle: {
    color: '#73839B',
    fontSize: typography.sizes.xs,
    fontWeight: '800',
    letterSpacing: 0,
    marginBottom: spacing.md,
  },
  chartRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  chartColumn: {
    flex: 1,
    alignItems: 'center',
  },
  barSlot: {
    height: 74,
    width: 26,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  bar: {
    width: 18,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
  },
  barGreen: {
    backgroundColor: '#10B981',
  },
  barOrange: {
    backgroundColor: '#F59E0B',
  },
  barRed: {
    backgroundColor: '#EF4444',
  },
  dayLabel: {
    color: '#8A99AD',
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.bold,
    marginTop: spacing.sm,
  },
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.lg,
    ...shadow.card,
  },
  whatsappIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#CFFAE9',
  },
  summaryTextBlock: {
    flex: 1,
  },
  summaryTitle: {
    color: colors.ink,
    fontSize: typography.sizes.md,
    fontWeight: '800',
  },
  summaryBody: {
    color: colors.inkMuted,
    fontSize: typography.sizes.xs,
    lineHeight: 17,
    marginTop: 2,
  },
  companyCard: {
    height: 128,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    ...shadow.card,
  },
  companyGhostTop: {
    position: 'absolute',
    top: 26,
    width: 56,
    height: 35,
    borderRadius: radius.md,
    backgroundColor: '#F7F9FC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  companyGhostDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#F0F4FA',
  },
  lockCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  companyGhostBottom: {
    position: 'absolute',
    bottom: -10,
    width: 164,
    height: 42,
    borderTopLeftRadius: 82,
    borderTopRightRadius: 82,
    backgroundColor: '#FAFBFD',
  },
});
