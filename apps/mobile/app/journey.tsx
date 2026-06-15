import { View, Text, StyleSheet, ScrollView, Pressable, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { colors, radius, spacing, typography } from '../lib/theme';
import { ScreenHeader } from '../components/ScreenHeader';
import { api } from '../lib/api';
import { canonicalizeJourney } from '../context/AppContext';

type Milestone = {
  id?: string;
  key?: string;
  title?: string;
  label?: string;
  points: number;
  completed: boolean;
};

type JourneyResponse = {
  track: 'admin' | 'employee';
  milestones: Milestone[];
  balancePoints: number;
  totalPoints: number;
  streakDays: number;
  badge: string;
};

const ACCENT = '#1E40AF';
const ACCENT_LIGHT = '#DBEAFE';
const DONE = '#22C55E';
const DONE_LIGHT = '#DCFCE7';
const LOCKED = '#94A3B8';
const NODE_SIZE = 64;

const ICON_BY_KEY: Record<string, keyof typeof import('@expo/vector-icons').Ionicons.glyphMap> = {
  login: 'shield-checkmark',
  biometrics: 'finger-print',
  location_access: 'location',
  check_in: 'log-in',
  check_out: 'log-out',
  dashboard: 'grid',
  enhance_security: 'shield',
  adding_members: 'people-circle',
  exchange_points: 'gift',
  first_challenge: 'trophy',
  team_leader_check: 'checkbox',
  account_created: 'person-circle',
  login_authentica: 'shield-checkmark',
  fingerprint_setup: 'finger-print',
  face_setup: 'happy',
  voice_setup: 'mic',
  full_security_unlocked: 'shield',
  first_check_in: 'log-in',
  first_check_out: 'log-out',
  on_time_checkin: 'time',
  on_time_checkout: 'time',
  full_shift_completed: 'checkmark-done-circle',
  three_day_streak: 'flame-outline',
  five_day_streak: 'flame',
  seven_day_streak: 'flame',
  on_time_week: 'sunny',
  perfect_month: 'calendar',
  team_player: 'people',
  points_master: 'star',
  referral_success: 'person-add',
  company_setup_completed: 'business',
  first_employee_invited: 'person-add',
  add_team_members: 'people-circle',
  connect_beacon: 'bluetooth',
  first_team_report: 'bar-chart',
  weekly_digest_setup: 'logo-whatsapp',
  location_setup: 'location',
};

function milestoneI18nKey(milestone: Milestone) {
  const id = milestone.id ?? milestone.key ?? '';
  const keyMap: Record<string, string> = {
    'account-created': 'account_created',
    'location-access': 'location_access',
    'check-in': 'check_in',
    'check-out': 'check_out',
    'enhance-security': 'enhance_security',
    'adding-members': 'adding_members',
    'exchange-points': 'exchange_points',
    'first-challenge': 'first_challenge',
    'team-leader-check': 'team_leader_check',
    'login-authentica': 'login_authentica',
    'fingerprint-setup': 'fingerprint_setup',
    'first-checkin': 'first_check_in',
    'first-checkout': 'first_check_out',
    'add-team-members': 'add_team_members',
  };
  return keyMap[id] ?? id.replace(/-/g, '_');
}

/**
 * Mockup 14 — Your Journey (zig-zag game-board layout, ported from
 * Replit Pendul `journey-overview.tsx`). Milestones alternate left/right
 * along a winding dotted trail, with a "NOW" badge on the next non-
 * completed step and an info card with title + points pill + description.
 */
export default function Journey() {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const { data, isLoading } = useQuery({
    queryKey: ['journey'],
    queryFn: () => api<JourneyResponse>('/api/journey/me'),
  });

  if (!data && !isLoading) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: '#F0F6FF' }}>
        <ScreenHeader title={t('journey.title')} />
        <View style={{ padding: spacing.lg }}>
          <Text style={{ color: colors.inkMuted }}>{t('common.error')}</Text>
        </View>
      </SafeAreaView>
    );
  }

  const milestones = data ? canonicalizeJourney(data as any).milestones : [];
  const total = milestones.length;
  const done = milestones.filter((m) => m.completed).length;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;

  // Card width — leave room for the node circle and the gap on the side
  const cardWidth = (width - 48 - NODE_SIZE - 14) * 0.9;

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader title={t('journey.title')} />

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Ionicons name="map" size={28} color={ACCENT} />
          <View>
            <Text style={styles.headerTitle}>{t('journey.heroTitle')}</Text>
            <Text style={styles.headerSub}>{t('journey.headerSub', { done, total })}</Text>
          </View>
        </View>
      </View>

      {/* Progress */}
      <View style={styles.progressWrap}>
        <View style={styles.progressBg}>
          <View style={[styles.progressFill, { width: `${pct}%` }]} />
        </View>
        <Text style={styles.progressPct}>{t('journey.percentDone', { pct })}</Text>
      </View>

      {/* Game-map */}
      <ScrollView contentContainerStyle={styles.mapContainer} showsVerticalScrollIndicator={false}>
        <Text style={styles.sectionTitle}>{t('journey.sectionMilestones')}</Text>

        {milestones.map((m, idx) => {
          const isDone = m.completed;
          const isNext = !isDone && idx > 0 && (milestones[idx - 1]?.completed ?? false);
          const isFirst = idx === 0;
          const isUpcoming = !isDone && (isFirst || isNext);
          const showNowBadge = isUpcoming && !isFirst && m.id !== 'adding-members';
          const isLeft = idx % 2 === 0;

          const nodeColor = isDone ? DONE : isUpcoming ? ACCENT : '#E2E8F0';
          const nodeBg = isDone ? DONE : isUpcoming ? ACCENT_LIGHT : '#F1F5F9';
          const iconColor = isDone ? '#fff' : isUpcoming ? ACCENT : LOCKED;
          const milestoneKey = milestoneI18nKey(m);
          const iconName = ICON_BY_KEY[milestoneKey] ?? 'star-outline';

          return (
            <View key={m.id ?? idx}>
              <View style={[styles.nodeRow, isLeft ? styles.nodeRowLeft : styles.nodeRowRight]}>
                {/* Node circle */}
                <View
                  style={[
                    styles.node,
                    {
                      backgroundColor: nodeBg,
                      borderColor: nodeColor,
                      borderWidth: isUpcoming ? 3 : 2,
                      shadowColor: isUpcoming ? ACCENT : isDone ? DONE : 'transparent',
                      shadowOpacity: isUpcoming || isDone ? 0.25 : 0,
                      shadowRadius: isUpcoming ? 12 : 6,
                      shadowOffset: { width: 0, height: 0 },
                      elevation: isUpcoming ? 8 : isDone ? 4 : 0,
                    },
                  ]}
                >
                  <Ionicons name={iconName} size={26} color={iconColor} />
                  {isDone && (
                    <View style={styles.checkBadge}>
                      <Ionicons name="checkmark" size={10} color="#fff" />
                    </View>
                  )}
                  {showNowBadge && (
                    <View style={styles.nowBadge}>
                      <Text style={styles.nowBadgeText}>{t('journey.now')}</Text>
                    </View>
                  )}
                </View>

                {/* Info card */}
                <Pressable
                  style={[
                    styles.card,
                    { width: cardWidth },
                    isDone && styles.cardDone,
                    isUpcoming && styles.cardNext,
                    !isDone && !isUpcoming && { opacity: 0.5 },
                  ]}
                  onPress={() => {
                    if (isUpcoming && (m.id === 'adding-members' || m.id === 'add-team-members')) {
                      router.push('/invite-members-choice');
                      return;
                    }
                    if (isUpcoming && (m.id === 'exchange-points' || m.id === 'first-challenge')) {
                      router.push('/exchange-points');
                    }
                  }}
                >
                  <View style={styles.cardTitleRow}>
                    <Text
                      style={[
                        styles.cardTitle,
                        isDone && { color: colors.ink },
                        isUpcoming && { color: ACCENT },
                        !isDone && !isUpcoming && { color: LOCKED },
                      ]}
                      numberOfLines={1}
                    >
                      {getMilestoneLabel(m, t)}
                    </Text>
                    <View style={[styles.ptsPill, { backgroundColor: isDone ? DONE_LIGHT : ACCENT_LIGHT }]}>
                      <Ionicons name="star" size={10} color={isDone ? DONE : ACCENT} />
                      <Text style={[styles.ptsText, { color: isDone ? DONE : ACCENT }]}>{m.points}</Text>
                    </View>
                  </View>
                  <Text style={styles.cardDesc} numberOfLines={2}>
                    {t(`journey.descriptions.${milestoneKey}`, { defaultValue: '' })}
                  </Text>
                </Pressable>
              </View>

              {/* Trail dots between nodes */}
              {idx < milestones.length - 1 && <TrailDots isDone={isDone} toRight={isLeft} width={width} />}
            </View>
          );
        })}

        <View style={{ height: spacing.lg }} />
      </ScrollView>

      {/* Footer CTA */}
      <View style={styles.footer}>
        <Pressable
          style={({ pressed }) => [styles.startBtn, pressed && { opacity: 0.85 }]}
          onPress={() => router.push('/journey-map')}
        >
          <Ionicons name="map" size={20} color="#fff" />
          <Text style={styles.startBtnText}>{t('journey.openMap')}</Text>
          <Ionicons name="arrow-forward" size={20} color="#fff" />
        </Pressable>
        <Pressable
          style={({ pressed }) => [styles.footerLink, pressed && { opacity: 0.75 }]}
          onPress={() => router.replace('/(tabs)')}
        >
          <Text style={styles.footerNote}>{t('journey.mapFooter')}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

/** Diagonal dotted trail between two zig-zag milestone nodes. */
function TrailDots({ isDone, toRight, width }: { isDone: boolean; toRight: boolean; width: number }) {
  const trackWidth = width - 48;
  const dotCount = 9;
  const color = isDone ? DONE : '#CBD5E1';
  return (
    <View style={trailStyles.wrap}>
      {Array.from({ length: dotCount }).map((_, i) => {
        const ratio = i / (dotCount - 1);
        const x = toRight ? ratio * trackWidth : (1 - ratio) * trackWidth;
        const y = ratio * 44;
        const size = i === 0 || i === dotCount - 1 ? 10 : 7;
        return (
          <View
            key={i}
            style={{
              position: 'absolute',
              left: x - size / 2,
              top: y - size / 2 + 4,
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: color,
              opacity: isDone ? 1 : 0.5 + (1 - ratio) * 0.3,
            }}
          />
        );
      })}
    </View>
  );
}

function getMilestoneLabel(milestone: Milestone, t: (key: string) => string) {
  const key = milestoneI18nKey(milestone);
  const translationKey = `journey.milestones.${key}`;
  const translated = t(translationKey);
  return translated === translationKey ? (milestone.title ?? milestone.label ?? key) : translated;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F0F6FF' },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
    marginTop: spacing.sm,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  headerTitle: { fontSize: 22, fontWeight: '800', color: colors.ink },
  headerSub: { fontSize: 13, color: '#64748B', marginTop: 2 },
  // Progress
  progressWrap: { paddingHorizontal: spacing.lg, gap: 6, marginBottom: spacing.sm },
  progressBg: { height: 6, backgroundColor: ACCENT_LIGHT, borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: 6, backgroundColor: ACCENT, borderRadius: 3 },
  progressPct: { fontSize: 12, color: '#64748B', fontWeight: '600', textAlign: 'right' },

  // Map
  mapContainer: { paddingHorizontal: spacing.xl, paddingTop: spacing.sm, paddingBottom: spacing.lg },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: spacing.lg,
  },

  // Node row
  nodeRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  nodeRowLeft: { justifyContent: 'flex-start' },
  nodeRowRight: { justifyContent: 'flex-end' },
  node: {
    width: NODE_SIZE,
    height: NODE_SIZE,
    borderRadius: NODE_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  checkBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: DONE,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#F0F6FF',
  },
  nowBadge: {
    position: 'absolute',
    bottom: -6,
    backgroundColor: ACCENT,
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderWidth: 1.5,
    borderColor: '#F0F6FF',
  },
  nowBadgeText: { fontSize: 8, fontWeight: '900', color: '#fff', letterSpacing: 0.5 },

  // Info card
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 12,
    gap: 4,
    shadowColor: ACCENT,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardDone: { borderColor: `${DONE}40`, backgroundColor: '#F0FDF4' },
  cardNext: { borderColor: `${ACCENT}50`, backgroundColor: '#EFF6FF', shadowOpacity: 0.12 },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  cardTitle: { fontSize: 13, fontWeight: '700', flex: 1 },
  ptsPill: { flexDirection: 'row', alignItems: 'center', gap: 3, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2 },
  ptsText: { fontSize: 11, fontWeight: '700' },
  cardDesc: { fontSize: 12, color: '#64748B', lineHeight: 17 },

  // Footer
  footer: {
    padding: spacing.lg,
    paddingBottom: spacing.xl,
    gap: 10,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  startBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: ACCENT,
    borderRadius: 16,
    paddingVertical: 18,
  },
  startBtnText: { color: '#fff', fontSize: 17, fontWeight: '800', flex: 1, textAlign: 'center' },
  footerNote: { fontSize: 12, color: '#64748B', textAlign: 'center', textDecorationLine: 'underline' },
  footerLink: { alignSelf: 'center', paddingVertical: 4, paddingHorizontal: 8 },
});

const trailStyles = StyleSheet.create({
  wrap: { height: 52, position: 'relative', marginHorizontal: 24 },
});
