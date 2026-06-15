import { useEffect, useRef } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { colors, radius, spacing, typography } from '../lib/theme';
import { useSessionSummary } from '../lib/sessionSummary';

/**
 * Post-shift recap — ported from Replit Pendul `session-summary.tsx`.
 *
 *   Hero: green check halo + "Shift Complete!" + shift name
 *   Stats: Points Earned (primary card) + Duration (light card) — 2-up
 *   Details: check-in / check-out / verification / total points
 *   Milestone callout: trophy + forward-looking encouragement
 *   Footer: Go to Homepage (primary) + Start Another Shift (secondary)
 *
 * Data is passed via the in-memory `useSessionSummary` store from /checkout
 * on a successful check-out. If the store is empty (deep link, etc.), we
 * fall back gracefully and bounce to home.
 */
export default function SessionSummary() {
  const { t } = useTranslation();
  const session = useSessionSummary((s) => s.current);
  const clear = useSessionSummary((s) => s.clear);

  const scale = useRef(new Animated.Value(0.7)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const slide = useRef(new Animated.Value(40)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, tension: 80, friction: 7, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 1, duration: 400, useNativeDriver: true }),
      Animated.spring(slide, { toValue: 0, tension: 80, friction: 10, useNativeDriver: true }),
    ]).start();
  }, [scale, opacity, slide]);

  // Deep link fallback: if no session data, send the user home.
  useEffect(() => {
    if (!session) {
      const id = setTimeout(() => router.replace('/(tabs)'), 100);
      return () => clearTimeout(id);
    }
    return undefined;
  }, [session]);

  function goHome() {
    clear();
    router.replace('/(tabs)');
  }

  function checkInAgain() {
    clear();
    router.replace('/checkin');
  }

  if (!session) return null;

  const minutes = session.durationMinutes ?? 0;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const durationStr = h > 0 ? `${h}h ${m}m` : `${m}m`;
  const checkInStr = session.checkInAt ? formatClock(session.checkInAt) : '—';
  const checkOutStr = session.checkOutAt ? formatClock(session.checkOutAt) : '—';
  const verifLabel = session.verification
    ? t(`shift.summary.verification${capitalize(session.verification)}`, {
        defaultValue: capitalize(session.verification),
      })
    : '—';

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Hero */}
        <Animated.View style={[styles.hero, { transform: [{ scale }], opacity }]}>
          <View style={styles.checkCircle}>
            <Ionicons name="checkmark" size={44} color="#fff" />
          </View>
          <Text style={styles.heroTitle}>{t('shift.summary.heroTitle')}</Text>
          <Text style={styles.heroSub}>
            {t('shift.summary.heroSub', { shiftName: session.shiftName ?? '' })}
          </Text>
        </Animated.View>

        {/* Big stats */}
        <Animated.View style={[styles.statsRow, { transform: [{ translateY: slide }], opacity }]}>
          <View style={[styles.bigStat, styles.bigStatPrimary]}>
            <Ionicons name="star" size={24} color="#fff" />
            <Text style={styles.bigStatNumLight}>{session.pointsEarned}</Text>
            <Text style={styles.bigStatLabelLight}>{t('shift.summary.pointsCard')}</Text>
          </View>
          <View style={[styles.bigStat, styles.bigStatLight]}>
            <Ionicons name="time" size={22} color={colors.ink} />
            <Text style={styles.bigStatNumDark}>{durationStr}</Text>
            <Text style={styles.bigStatLabelDark}>{t('shift.summary.durationCard')}</Text>
          </View>
        </Animated.View>

        {/* Detail card */}
        <Animated.View style={[styles.detailCard, { transform: [{ translateY: slide }], opacity }]}>
          <Text style={styles.detailTitle}>{t('shift.summary.detailsHeader')}</Text>

          <DetailRow icon="time-outline" label={t('shift.summary.checkInTime')} value={checkInStr} />
          <View style={styles.divider} />
          <DetailRow icon="time-outline" label={t('shift.summary.checkOutTime')} value={checkOutStr} />
          <View style={styles.divider} />
          <DetailRow
            icon="finger-print"
            label={t('shift.summary.verification')}
            value={verifLabel}
          />
          <View style={styles.divider} />
          <DetailRow
            icon="star-outline"
            label={t('shift.summary.totalPoints')}
            value={`${session.totalPoints ?? 0}`}
          />
        </Animated.View>

        {/* Milestone callout */}
        <Animated.View style={[styles.milestoneRow, { opacity }]}>
          <Ionicons name="trophy" size={22} color={colors.warning} />
          <View style={{ flex: 1 }}>
            <Text style={styles.milestoneTitle}>{t('shift.summary.milestoneTitle')}</Text>
            <Text style={styles.milestoneDesc}>
              {session.milestoneLabel ?? t('shift.summary.milestoneDesc')}
            </Text>
          </View>
        </Animated.View>

        <View style={{ height: spacing.lg }} />
      </ScrollView>

      <View style={styles.footer}>
        <Pressable
          style={({ pressed }) => [styles.homeBtn, pressed && { opacity: 0.85 }]}
          onPress={goHome}
        >
          <Ionicons name="home" size={20} color="#fff" />
          <Text style={styles.homeBtnText}>{t('shift.summary.goHome')}</Text>
        </Pressable>
        <Pressable
          style={({ pressed }) => [styles.checkInAgainBtn, pressed && { opacity: 0.85 }]}
          onPress={checkInAgain}
        >
          <Ionicons name="finger-print" size={18} color={colors.primary} />
          <Text style={styles.checkInAgainText}>{t('shift.summary.checkInAgain')}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

function DetailRow({
  icon,
  label,
  value,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
}) {
  return (
    <View style={styles.detailRow}>
      <Ionicons name={icon} size={16} color={colors.inkMuted} />
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

function pad(n: number) {
  return n < 10 ? `0${n}` : `${n}`;
}
function formatClock(iso: string) {
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surfaceAlt },
  scroll: { padding: spacing.xl, paddingTop: spacing.xxl, gap: spacing.md },

  hero: { alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xs },
  checkCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: colors.success,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.success,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 6,
  },
  heroTitle: { fontSize: 34, fontWeight: '900', color: colors.ink, letterSpacing: -0.5 },
  heroSub: { fontSize: 15, color: colors.inkMuted },

  statsRow: { flexDirection: 'row', gap: spacing.md },
  bigStat: { flex: 1, borderRadius: 20, padding: spacing.lg, alignItems: 'center', gap: 6 },
  bigStatPrimary: { backgroundColor: colors.primary },
  bigStatLight: { backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border },
  bigStatNumLight: { fontSize: 28, fontWeight: '900', color: '#fff' },
  bigStatNumDark: { fontSize: 28, fontWeight: '900', color: colors.ink },
  bigStatLabelLight: { fontSize: 12, color: 'rgba(255,255,255,0.75)', fontWeight: typography.weights.medium },
  bigStatLabelDark: { fontSize: 12, color: colors.inkMuted, fontWeight: typography.weights.medium },

  detailCard: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: spacing.lg,
    gap: 14,
  },
  detailTitle: { fontSize: typography.sizes.md, fontWeight: '800', color: colors.ink, marginBottom: 4 },
  detailRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  detailLabel: { color: colors.inkMuted, fontSize: typography.sizes.sm, flex: 1 },
  detailValue: { color: colors.ink, fontWeight: typography.weights.semibold, fontSize: typography.sizes.sm },
  divider: { height: 1, backgroundColor: colors.border, marginLeft: 32 },

  milestoneRow: {
    flexDirection: 'row',
    gap: spacing.md,
    backgroundColor: '#FEF3C7',
    borderRadius: radius.xl,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  milestoneTitle: { fontSize: typography.sizes.md, fontWeight: '800', color: colors.ink },
  milestoneDesc: { fontSize: typography.sizes.sm, color: colors.inkMuted, marginTop: 2, lineHeight: 18 },

  footer: {
    padding: spacing.lg,
    gap: spacing.sm,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  homeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.primary,
    borderRadius: 16,
    paddingVertical: 16,
  },
  homeBtnText: { color: '#fff', fontSize: typography.sizes.md, fontWeight: '800' },
  checkInAgainBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: 'transparent',
    paddingVertical: 12,
  },
  checkInAgainText: { color: colors.primary, fontWeight: typography.weights.semibold, fontSize: typography.sizes.sm },
});
