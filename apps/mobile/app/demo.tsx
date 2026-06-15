import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { colors, radius, spacing, typography } from '../lib/theme';

/**
 * Mockup 8 — Interactive Demo (5-step walkthrough).
 * Mirrors the Replit Pendul interactive demo: a single route with an
 * internal step state (1–5), accent-color theming per step, and a
 * stepper bar at the top. Each step has a unique interactive body.
 *
 *   1 Biometric Check-in (purple)  — tap fingerprint → scanning → verified
 *   2 Aha Moment (amber)            — points celebration card
 *   3 Leaderboard (green)           — reveal top-4 with "You" highlighted
 *   4 Streak Badge (red)            — 7-day streak card
 *   5 Weekly Summary (blue)         — recap stats + bar chart
 *
 * The Welcome screen's "See it in action — 1 min demo" link routes here.
 */

type StepKey = 'biometric' | 'aha' | 'leaderboard' | 'streak' | 'summary';

const STEPS: { key: StepKey; icon: keyof typeof Ionicons.glyphMap; accent: string; tint: string }[] = [
  { key: 'biometric', icon: 'finger-print', accent: '#7C5CFC', tint: '#EEEAFE' },
  { key: 'aha', icon: 'sparkles', accent: '#F59E0B', tint: '#FEF3C7' },
  { key: 'leaderboard', icon: 'trophy', accent: '#10B981', tint: '#D1FAE5' },
  { key: 'streak', icon: 'flame', accent: '#DC2626', tint: '#FEE2E2' },
  { key: 'summary', icon: 'stats-chart', accent: '#3B82F6', tint: '#DBEAFE' },
];

export default function Demo() {
  const { t } = useTranslation();
  const [step, setStep] = useState(0); // 0..4
  const total = STEPS.length;
  const cur = STEPS[step]!;

  function goNext() {
    if (step < total - 1) setStep((s) => s + 1);
    else finish();
  }
  function goBack() {
    if (step > 0) setStep((s) => s - 1);
  }
  function finish() {
    router.replace('/welcome');
  }

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          style={styles.back}
        >
          <Ionicons name="chevron-back" size={22} color={colors.ink} />
        </Pressable>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>{t('demo.title')}</Text>
          <Text style={styles.headerSub}>{t('demo.stepOf', { n: step + 1, total })}</Text>
        </View>
        <Pressable onPress={finish} hitSlop={10} style={styles.skipBtn}>
          <Text style={styles.skipText}>{t('demo.skip')}</Text>
        </Pressable>
      </View>

      {/* Stepper */}
      <View style={styles.stepper}>
        {STEPS.map((s, i) => {
          const isDone = i < step;
          const isActive = i === step;
          return (
            <View key={s.key} style={styles.stepperCol}>
              <View
                style={[
                  styles.stepDot,
                  isDone && { backgroundColor: s.accent, borderColor: s.accent },
                  isActive && { borderColor: s.accent, backgroundColor: '#fff', borderWidth: 2 },
                ]}
              >
                {isDone ? (
                  <Ionicons name="checkmark" size={14} color="#fff" />
                ) : (
                  <Ionicons
                    name={s.icon}
                    size={14}
                    color={isActive ? s.accent : colors.inkSubtle}
                  />
                )}
              </View>
              <Text
                style={[
                  styles.stepLabel,
                  isActive && { color: s.accent, fontWeight: typography.weights.bold },
                ]}
                numberOfLines={1}
              >
                {t(`demo.steps.${s.key}`)}
              </Text>
              {i < total - 1 && (
                <View
                  style={[styles.stepLine, isDone && { backgroundColor: s.accent }]}
                />
              )}
            </View>
          );
        })}
      </View>

      {/* Body */}
      <ScrollView contentContainerStyle={styles.bodyWrap} showsVerticalScrollIndicator={false}>
        {cur.key === 'biometric' && <StepBiometric onNext={goNext} accent={cur.accent} />}
        {cur.key === 'aha' && <StepAha onNext={goNext} accent={cur.accent} tint={cur.tint} />}
        {cur.key === 'leaderboard' && (
          <StepLeaderboard onNext={goNext} accent={cur.accent} />
        )}
        {cur.key === 'streak' && <StepStreak onNext={goNext} accent={cur.accent} tint={cur.tint} />}
        {cur.key === 'summary' && <StepSummary onFinish={finish} accent={cur.accent} />}
      </ScrollView>

      {/* Back footer */}
      {step > 0 && (
        <Pressable onPress={goBack} style={styles.backFooter} hitSlop={10}>
          <Ionicons name="arrow-back" size={16} color={colors.inkMuted} />
          <Text style={styles.backFooterText}>{t('demo.back')}</Text>
        </Pressable>
      )}
    </SafeAreaView>
  );
}

/* ─────────────── Step 1 — Biometric ─────────────── */
function StepBiometric({ onNext, accent }: { onNext: () => void; accent: string }) {
  const { t } = useTranslation();
  const [phase, setPhase] = useState<'idle' | 'scanning' | 'done'>('idle');
  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (phase === 'scanning') {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulse, { toValue: 1.12, duration: 600, useNativeDriver: true }),
          Animated.timing(pulse, { toValue: 1, duration: 600, useNativeDriver: true }),
        ]),
      );
      loop.start();
      const id = setTimeout(() => {
        loop.stop();
        setPhase('done');
      }, 1600);
      return () => {
        loop.stop();
        clearTimeout(id);
      };
    }
    return undefined;
  }, [phase, pulse]);

  const isDone = phase === 'done';
  const circleColor = isDone ? '#10B981' : accent;

  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{t('demo.biometric.title')}</Text>
      <Text style={styles.cardSub}>{t('demo.biometric.sub')}</Text>

      <Pressable
        onPress={() => phase === 'idle' && setPhase('scanning')}
        disabled={phase !== 'idle'}
        style={styles.bioCircleWrap}
      >
        <Animated.View
          style={[
            styles.bioCircle,
            { backgroundColor: circleColor, transform: [{ scale: pulse }] },
          ]}
        >
          <Ionicons
            name={isDone ? 'checkmark' : 'finger-print'}
            size={68}
            color="#fff"
          />
        </Animated.View>
      </Pressable>

      {phase === 'scanning' && (
        <Text style={[styles.bioState, { color: colors.inkMuted }]}>
          {t('demo.biometric.scanning')}
        </Text>
      )}
      {isDone && (
        <Text style={[styles.bioState, { color: '#059669', fontWeight: typography.weights.semibold }]}>
          ✓{' '}
          {t('demo.biometric.verified', {
            time: t('demo.biometric.verifiedTime'),
          })}
        </Text>
      )}

      {isDone && <BigBtn label={t('demo.next')} accent={accent} onPress={onNext} />}
    </View>
  );
}

/* ─────────────── Step 2 — Aha Moment ─────────────── */
function StepAha({ onNext, accent, tint }: { onNext: () => void; accent: string; tint: string }) {
  const { t } = useTranslation();
  const enter = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(enter, { toValue: 1, tension: 90, friction: 9, useNativeDriver: true }).start();
  }, [enter]);

  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{t('demo.aha.title')}</Text>
      <Text style={styles.cardSub}>{t('demo.aha.sub')}</Text>

      <Animated.View
        style={[
          styles.ahaCard,
          { backgroundColor: tint, borderColor: '#FCD34D', transform: [{ scale: enter }] },
        ]}
      >
        <View style={[styles.ahaIcon, { backgroundColor: accent }]}>
          <Ionicons name="sparkles" size={26} color="#fff" />
        </View>
        <Text style={styles.ahaLabel}>{t('demo.aha.label')}</Text>
        <Text style={styles.ahaMilestone}>{t('demo.aha.milestone')}</Text>
        <Text style={[styles.ahaPoints, { color: accent }]}>
          {t('demo.aha.pointsValue', { n: 100 })}
        </Text>
        <View style={styles.ahaBadge}>
          <Text style={styles.ahaBadgeText}>🏆 {t('demo.aha.badge')} 👊</Text>
        </View>
        {/* confetti */}
        <View style={styles.confetti}>
          <View style={[styles.confettiDot, { backgroundColor: '#A78BFA', top: 6, right: 18 }]} />
          <View style={[styles.confettiDot, { backgroundColor: '#FCA5A5', top: 12, right: 60 }]} />
          <View style={[styles.confettiDot, { backgroundColor: '#FBBF24', bottom: 8, right: 30 }]} />
          <View style={[styles.confettiDot, { backgroundColor: '#34D399', bottom: 18, right: 80 }]} />
        </View>
        <Text style={styles.ahaBody}>{t('demo.aha.body')}</Text>
      </Animated.View>

      <BigBtn label={t('demo.next')} accent={accent} onPress={onNext} />
    </View>
  );
}

/* ─────────────── Step 3 — Leaderboard ─────────────── */
function StepLeaderboard({ onNext, accent }: { onNext: () => void; accent: string }) {
  const { t } = useTranslation();
  const [revealed, setRevealed] = useState(false);

  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{t('demo.leaderboard.title')}</Text>
      <Text style={styles.cardSub}>{t('demo.leaderboard.sub')}</Text>

      {!revealed ? (
        <Pressable
          style={({ pressed }) => [
            styles.revealBtn,
            { backgroundColor: accent, opacity: pressed ? 0.85 : 1 },
          ]}
          onPress={() => setRevealed(true)}
        >
          <Ionicons name="eye" size={18} color="#fff" />
          <Text style={styles.revealText}>{t('demo.leaderboard.reveal')}</Text>
        </Pressable>
      ) : (
        <View style={{ gap: 0 }}>
          <BoardRow rank={1} medal="🥇" name="Priya S." pts={320} />
          <BoardRow rank={2} medal="🥈" name="Marcus C." pts={295} />
          <BoardRow rank={3} medal="🥉" name={t('demo.leaderboard.youLabel')} pts={280} you accent={accent} />
          <BoardRow rank={4} medal="" name="James O." pts={265} />
          <View style={{ marginTop: spacing.md }}>
            <BigBtn label={t('demo.next')} accent={accent} onPress={onNext} />
          </View>
        </View>
      )}
    </View>
  );
}

function BoardRow({
  rank,
  medal,
  name,
  pts,
  you,
  accent,
}: {
  rank: number;
  medal: string;
  name: string;
  pts: number;
  you?: boolean;
  accent?: string;
}) {
  return (
    <View
      style={[
        styles.boardRow,
        you && { backgroundColor: '#D1FAE5', borderColor: accent ?? '#10B981' },
      ]}
    >
      <Text style={styles.boardRank}>#{rank}</Text>
      <Text style={styles.boardMedal}>{medal}</Text>
      <Text
        style={[styles.boardName, you && { color: accent ?? '#10B981', fontWeight: typography.weights.bold }]}
      >
        {name}
      </Text>
      <Text style={[styles.boardPts, you && { color: accent ?? '#10B981' }]}>{pts} pts</Text>
    </View>
  );
}

/* ─────────────── Step 4 — Streak ─────────────── */
function StepStreak({ onNext, accent, tint }: { onNext: () => void; accent: string; tint: string }) {
  const { t } = useTranslation();
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{t('demo.streak.title')}</Text>
      <Text style={styles.cardSub}>{t('demo.streak.sub')}</Text>

      <View style={[styles.streakCard, { backgroundColor: tint, borderColor: '#FCA5A5' }]}>
        <View style={[styles.streakIcon, { backgroundColor: accent }]}>
          <Ionicons name="flame" size={28} color="#fff" />
        </View>
        <Text style={[styles.streakNum, { color: accent }]}>7</Text>
        <Text style={styles.streakLabel}>{t('demo.streak.label')}</Text>
        <View style={[styles.streakBadge, { borderColor: '#FCA5A5' }]}>
          <Text style={[styles.streakBadgeText, { color: accent }]}>🔥 {t('demo.streak.badge')}</Text>
        </View>
        <View style={styles.streakDashes}>
          {Array.from({ length: 7 }).map((_, i) => (
            <View key={i} style={[styles.streakDash, { backgroundColor: accent }]} />
          ))}
        </View>
      </View>

      <BigBtn label={t('demo.next')} accent={accent} onPress={onNext} />
    </View>
  );
}

/* ─────────────── Step 5 — Weekly Summary ─────────────── */
function StepSummary({ onFinish, accent }: { onFinish: () => void; accent: string }) {
  const { t } = useTranslation();
  // Bar heights as fractions, M T W T F
  const bars = [0.95, 1, 0.85, 0.55, 1];

  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{t('demo.summary.title')}</Text>
      <Text style={styles.cardSub}>{t('demo.summary.sub')}</Text>

      <View style={styles.summaryCard}>
        <View style={styles.summaryHeader}>
          <View style={[styles.summaryIcon, { backgroundColor: accent }]}>
            <Ionicons name="stats-chart" size={18} color="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.summaryWeek}>
              {t('demo.summary.week', { range: 'Apr 13–19' })}
            </Text>
            <Text style={styles.summaryPerson}>
              {t('demo.summary.person', { name: 'Sarah', role: 'Operations' })}
            </Text>
          </View>
        </View>

        <View style={styles.summaryGrid}>
          <SummaryStat
            value="100%"
            label={t('demo.summary.stats.checkInRate')}
            icon="checkmark-circle"
            iconColor={accent}
          />
          <SummaryStat
            value="94%"
            label={t('demo.summary.stats.onTime')}
            icon="time"
            iconColor={accent}
          />
          <SummaryStat
            value="7d"
            label={t('demo.summary.stats.streak')}
            icon="flame"
            iconColor={'#DC2626'}
          />
          <SummaryStat
            value="+540"
            label={t('demo.summary.stats.pointsEarned')}
            icon="sparkles"
            iconColor={accent}
          />
        </View>

        <View style={styles.barChart}>
          {bars.map((h, i) => {
            const day = ['M', 'T', 'W', 'T', 'F'][i];
            return (
              <View key={i} style={styles.barCol}>
                <View style={[styles.bar, { height: 80 * h, backgroundColor: accent }]} />
                <Text style={styles.barDay}>{day}</Text>
              </View>
            );
          })}
        </View>
      </View>

      <BigBtn label={t('demo.finish')} accent={accent} onPress={onFinish} />
    </View>
  );
}

function SummaryStat({
  value,
  label,
  icon,
  iconColor,
}: {
  value: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconColor: string;
}) {
  return (
    <View style={styles.statBox}>
      <Ionicons name={icon} size={18} color={iconColor} style={{ marginBottom: 4 }} />
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

/* ─────────────── Shared Big CTA ─────────────── */
function BigBtn({ label, accent, onPress }: { label: string; accent: string; onPress: () => void }) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.bigBtn,
        { backgroundColor: accent, opacity: pressed ? 0.9 : 1 },
      ]}
      onPress={onPress}
    >
      <Text style={styles.bigBtnText}>{label}</Text>
      <Ionicons name="arrow-forward" size={18} color="#fff" />
    </Pressable>
  );
}

/* ─────────────── Styles ─────────────── */
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surfaceAlt },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  back: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: { flex: 1, paddingHorizontal: spacing.md },
  headerTitle: {
    fontSize: typography.sizes.md,
    fontWeight: typography.weights.bold,
    color: colors.ink,
  },
  headerSub: {
    fontSize: typography.sizes.xs,
    color: colors.inkMuted,
    marginTop: 1,
  },
  skipBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
  },
  skipText: { color: colors.inkMuted, fontSize: typography.sizes.sm, fontWeight: typography.weights.semibold },

  // Stepper
  stepper: {
    flexDirection: 'row',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
  },
  stepperCol: { flex: 1, alignItems: 'center', position: 'relative' },
  stepDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  stepLabel: {
    fontSize: 10,
    color: colors.inkMuted,
    marginTop: 6,
    maxWidth: 70,
    textAlign: 'center',
  },
  stepLine: {
    position: 'absolute',
    top: 14,
    left: '50%',
    right: '-50%',
    height: 2,
    backgroundColor: colors.border,
    zIndex: 1,
  },

  // Body
  bodyWrap: { padding: spacing.lg, paddingTop: 0, paddingBottom: spacing.xxl * 2 },
  card: {
    backgroundColor: '#fff',
    borderRadius: radius.xl,
    padding: spacing.lg,
    gap: spacing.md,
    shadowColor: '#0F172A',
    shadowOpacity: 0.05,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  cardTitle: {
    fontSize: typography.sizes.xl,
    fontWeight: typography.weights.bold,
    color: colors.ink,
  },
  cardSub: { color: colors.inkMuted, fontSize: typography.sizes.sm, lineHeight: 20 },

  // Step 1 — Biometric
  bioCircleWrap: { alignItems: 'center', paddingVertical: spacing.lg },
  bioCircle: {
    width: 140,
    height: 140,
    borderRadius: 70,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  bioState: { textAlign: 'center', fontSize: typography.sizes.sm, marginTop: -spacing.sm },

  // Step 2 — Aha
  ahaCard: {
    borderRadius: radius.xl,
    padding: spacing.lg,
    alignItems: 'center',
    gap: 4,
    borderWidth: 1.5,
    overflow: 'hidden',
  },
  ahaIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  ahaLabel: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.bold,
    letterSpacing: 1.5,
    color: '#92400E',
  },
  ahaMilestone: { fontSize: typography.sizes.lg, fontWeight: typography.weights.bold, color: colors.ink },
  ahaPoints: { fontSize: 30, fontWeight: typography.weights.bold, marginTop: 2 },
  ahaBadge: {
    backgroundColor: '#FED7AA',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    marginTop: spacing.xs,
  },
  ahaBadgeText: { color: '#92400E', fontWeight: typography.weights.semibold, fontSize: typography.sizes.sm },
  ahaBody: {
    color: colors.inkMuted,
    fontSize: typography.sizes.sm,
    textAlign: 'center',
    marginTop: spacing.sm,
  },
  confetti: { ...StyleSheet.absoluteFillObject, pointerEvents: 'none' as any },
  confettiDot: { position: 'absolute', width: 8, height: 8, borderRadius: 2, opacity: 0.85 },

  // Step 3 — Leaderboard
  revealBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: 14,
    borderRadius: radius.pill,
  },
  revealText: { color: '#fff', fontWeight: typography.weights.bold, fontSize: typography.sizes.md },
  boardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: 12,
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: 'transparent',
    marginVertical: 3,
  },
  boardRank: { width: 26, color: colors.inkMuted, fontWeight: typography.weights.bold, fontSize: typography.sizes.sm },
  boardMedal: { fontSize: 18, width: 22 },
  boardName: { flex: 1, color: colors.ink, fontWeight: typography.weights.medium },
  boardPts: { color: colors.ink, fontWeight: typography.weights.bold, fontSize: typography.sizes.sm },

  // Step 4 — Streak
  streakCard: {
    borderRadius: radius.xl,
    padding: spacing.lg,
    alignItems: 'center',
    gap: 6,
    borderWidth: 1.5,
  },
  streakIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  streakNum: { fontSize: 56, fontWeight: typography.weights.bold, lineHeight: 60 },
  streakLabel: { color: colors.inkMuted, fontSize: typography.sizes.sm, marginTop: -spacing.xs },
  streakBadge: {
    backgroundColor: '#FECACA',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    marginTop: spacing.xs,
    borderWidth: 1,
  },
  streakBadgeText: { fontWeight: typography.weights.semibold, fontSize: typography.sizes.sm },
  streakDashes: { flexDirection: 'row', gap: 6, marginTop: spacing.md, paddingHorizontal: spacing.md },
  streakDash: { width: 24, height: 4, borderRadius: 2 },

  // Step 5 — Summary
  summaryCard: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.xl,
    padding: spacing.md,
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  summaryHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  summaryIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryWeek: { color: colors.ink, fontWeight: typography.weights.bold, fontSize: typography.sizes.md },
  summaryPerson: { color: colors.inkMuted, fontSize: typography.sizes.xs, marginTop: 1 },
  summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  statBox: {
    width: '47%',
    backgroundColor: '#fff',
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: 2,
  },
  statValue: { color: colors.ink, fontSize: typography.sizes.xl, fontWeight: typography.weights.bold },
  statLabel: { color: colors.inkMuted, fontSize: typography.sizes.xs },
  barChart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    height: 110,
    paddingHorizontal: spacing.sm,
  },
  barCol: { alignItems: 'center', gap: 6, flex: 1 },
  bar: { width: 22, borderRadius: 4 },
  barDay: { fontSize: typography.sizes.xs, color: colors.inkMuted, fontWeight: typography.weights.medium },

  // Big CTA
  bigBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: 14,
    borderRadius: radius.pill,
    marginTop: spacing.sm,
  },
  bigBtnText: { color: '#fff', fontWeight: typography.weights.bold, fontSize: typography.sizes.md },

  // Back footer
  backFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surfaceAlt,
  },
  backFooterText: { color: colors.inkMuted, fontWeight: typography.weights.medium, fontSize: typography.sizes.sm },
});
