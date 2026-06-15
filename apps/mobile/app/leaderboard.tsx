import { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { colors, radius, spacing, typography } from '../lib/theme';
import { ScreenHeader } from '../components/ScreenHeader';
import { MedalAvatar } from '../components/MedalAvatar';
import { api } from '../lib/api';
import { useCompanySocket } from '../lib/realtime';

type Period = 'week' | 'month' | 'all';
type ViewMode = 'individual' | 'team';

type Row = {
  rank: number;
  userId: string;
  initials: string;
  name: string | null;
  role: string;
  streakDays: number;
  badge: string;
  points: number;
  team?: { id: string; name: string; nameEn?: string; color: string } | null;
  isMe: boolean;
};

type IndividualResponse = { period: Period; view: 'individual'; ranked: Row[]; me: Row | null; podium: Row[] };

type Team = { teamId: string | null; name: string; nameEn?: string; color: string; totalDelta: number; memberCount: number; avgDelta: number };
type TeamResponse = { period: Period; view: 'team'; teams: Team[] };

/**
 * Mockup 15 — Leaderboard.
 * Tabs (individual/team) · period chips · top-3 podium with medal avatars
 * (rank 1 elevated, gold/silver/bronze) · scrollable rest list ·
 * sticky "You" footer with rank + points.
 */
export default function Leaderboard() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [period, setPeriod] = useState<Period>('week');
  const [view, setView] = useState<ViewMode>('individual');

  const { data } = useQuery<IndividualResponse | TeamResponse>({
    queryKey: ['leaderboard', period, view],
    queryFn: () => api(`/api/leaderboard?period=${period}&view=${view}`),
    refetchOnWindowFocus: true,
  });

  // BRD §FR-E.04: leaderboard reflects real-time activity.
  useCompanySocket({
    'attendance:check-in': () => qc.invalidateQueries({ queryKey: ['leaderboard'] }),
    'attendance:check-out': () => qc.invalidateQueries({ queryKey: ['leaderboard'] }),
  });

  const indiv = view === 'individual' && data && 'ranked' in data ? (data as IndividualResponse) : null;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surfaceAlt }}>
      <ScreenHeader title={t('leaderboard.title')} />

      <View style={styles.controls}>
        <View style={styles.tabRow}>
          {(['individual', 'team'] as ViewMode[]).map((v) => (
            <Pressable key={v} onPress={() => setView(v)} style={[styles.tab, view === v && styles.tabActive]}>
              <Text style={[styles.tabText, view === v && styles.tabTextActive]}>
                {t(`leaderboard.view.${v}`)}
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.chipRow}>
          {(['week', 'month', 'all'] as Period[]).map((p) => (
            <Pressable key={p} onPress={() => setPeriod(p)} style={[styles.chip, period === p && styles.chipActive]}>
              <Text style={[styles.chipText, period === p && styles.chipTextActive]}>
                {t(`leaderboard.period.${p}`)}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {view === 'individual' && indiv ? (
          <IndividualBoard data={indiv} />
        ) : view === 'team' && data && 'teams' in data ? (
          <TeamBoard data={data as TeamResponse} />
        ) : null}
      </ScrollView>

      {/* Sticky "You" footer — only on individual view, only if user is ranked */}
      {indiv?.me && (
        <View style={styles.meFooter}>
          <View style={styles.meAvatar}>
            <Text style={styles.meAvatarText}>{indiv.me.initials || '–'}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.meLabel}>{t('leaderboard.yourRank', { rank: indiv.me.rank })}</Text>
            {indiv.me.streakDays > 0 && (
              <View style={styles.meStreakRow}>
                <Ionicons name="flame" size={14} color="#F97316" />
                <Text style={styles.meStreakText}>{indiv.me.streakDays}d streak</Text>
              </View>
            )}
          </View>
          <Text style={styles.mePoints}>{indiv.me.points}</Text>
        </View>
      )}
    </SafeAreaView>
  );
}

function IndividualBoard({ data }: { data: IndividualResponse }) {
  const { t } = useTranslation();
  const podium = (data.podium ?? []).slice(0, 3);
  const rest = (data.ranked ?? []).slice(3);

  // Order podium for visual: 2nd left, 1st center, 3rd right
  const second = podium.find((p) => p.rank === 2);
  const first = podium.find((p) => p.rank === 1);
  const third = podium.find((p) => p.rank === 3);
  const podiumColumns: (Row | undefined)[] = [second, first, third];

  return (
    <View style={{ gap: spacing.lg }}>
      {/* Podium */}
      {podium.length > 0 && (
        <View style={styles.podium}>
          {podiumColumns.map((p, i) => {
            if (!p) return <View key={i} style={{ flex: 1 }} />;
            const isFirst = p.rank === 1;
            return (
              <View key={p.userId} style={[styles.podiumCol, isFirst && styles.podiumColFirst]}>
                <MedalAvatar initials={p.initials || '–'} rank={p.rank as 1 | 2 | 3} size={isFirst ? 72 : 60} />
                <Text style={[styles.podiumName, isFirst && styles.podiumNameFirst]} numberOfLines={1}>
                  {p.name ?? p.initials}
                </Text>
                <Text style={styles.podiumPoints}>{p.points}</Text>
                <View style={[styles.podiumPedestal, isFirst ? styles.pedestalGold : p.rank === 2 ? styles.pedestalSilver : styles.pedestalBronze]}>
                  <Text style={styles.pedestalRank}>#{p.rank}</Text>
                </View>
              </View>
            );
          })}
        </View>
      )}

      {/* Rest of rankings */}
      {rest.length === 0 && data.ranked.length === 0 && (
        <Text style={styles.empty}>{t('leaderboard.notRanked')}</Text>
      )}
      {rest.map((r) => (
        <View key={r.userId} style={[styles.row, r.isMe && styles.rowMe]}>
          <Text style={styles.rank}>{r.rank}</Text>
          <View style={styles.avatarSm}>
            <Text style={styles.avatarSmText}>{r.initials || '–'}</Text>
          </View>
          <Text style={styles.rowName} numberOfLines={1}>
            {r.isMe && r.name ? r.name : r.initials}
          </Text>
          {r.team && (
            <View style={styles.teamBadge}>
              <View style={[styles.teamDot, { backgroundColor: r.team.color }]} />
              <Text style={styles.teamBadgeText} numberOfLines={1}>
                {r.team.nameEn ?? r.team.name}
              </Text>
            </View>
          )}
          {r.streakDays > 0 && (
            <View style={styles.streak}>
              <Ionicons name="flame" size={14} color="#F97316" />
              <Text style={styles.streakText}>{r.streakDays}</Text>
            </View>
          )}
          <Text style={styles.pointsRow}>{r.points}</Text>
        </View>
      ))}
    </View>
  );
}

function TeamBoard({ data }: { data: TeamResponse }) {
  const { t } = useTranslation();
  return (
    <View style={{ gap: spacing.sm }}>
      {data.teams.map((team, i) => {
        const name = team.nameEn ?? team.name;
        const displayName = name === 'General' ? t('leaderboard.notAssignedTeam') : name;
        return (
          <View key={team.teamId ?? team.name} style={styles.row}>
            <Text style={styles.rank}>{i + 1}</Text>
            <View style={[styles.teamDotLg, { backgroundColor: team.color }]} />
            <Text style={styles.rowName}>{displayName}</Text>
            <Text style={styles.deptMeta}>{team.memberCount}p</Text>
            <Text style={styles.pointsRow}>{Math.round(team.avgDelta)}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  controls: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, gap: spacing.sm },
  scrollContent: { padding: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xxl * 3, gap: spacing.lg },

  tabRow: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: radius.pill,
    padding: 4,
    gap: 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tab: { flex: 1, paddingVertical: 10, borderRadius: radius.pill, alignItems: 'center' },
  tabActive: { backgroundColor: colors.primary },
  tabText: { color: colors.inkMuted, fontWeight: typography.weights.medium, fontSize: typography.sizes.sm },
  tabTextActive: { color: '#fff' },

  chipRow: { flexDirection: 'row', gap: spacing.sm },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.primaryLight, borderColor: colors.primary },
  chipText: { color: colors.inkMuted, fontSize: typography.sizes.sm },
  chipTextActive: { color: colors.primary, fontWeight: typography.weights.semibold },

  // Podium
  podium: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingTop: spacing.lg,
  },
  podiumCol: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  podiumColFirst: {
    transform: [{ translateY: -16 }],
  },
  podiumName: {
    color: colors.ink,
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.semibold,
    marginTop: 4,
  },
  podiumNameFirst: { fontSize: typography.sizes.md },
  podiumPoints: {
    color: colors.primaryDark,
    fontWeight: typography.weights.bold,
    fontSize: typography.sizes.sm,
  },
  podiumPedestal: {
    width: '92%',
    paddingVertical: 10,
    borderTopLeftRadius: radius.md,
    borderTopRightRadius: radius.md,
    alignItems: 'center',
    marginTop: 4,
  },
  pedestalGold: { backgroundColor: '#FEF3C7', height: 60 },
  pedestalSilver: { backgroundColor: '#E2E8F0', height: 44 },
  pedestalBronze: { backgroundColor: '#FED7AA', height: 32 },
  pedestalRank: {
    color: colors.ink,
    fontWeight: typography.weights.bold,
    fontSize: typography.sizes.md,
  },

  // Rest list
  empty: { color: colors.inkSubtle, textAlign: 'center', paddingVertical: spacing.lg },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: '#fff',
    borderRadius: radius.lg,
    paddingVertical: 12,
    paddingHorizontal: spacing.md,
  },
  rowMe: { borderWidth: 2, borderColor: colors.primary },
  rank: { width: 22, color: colors.inkMuted, fontWeight: typography.weights.bold },
  avatarSm: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarSmText: { color: colors.primary, fontWeight: typography.weights.bold, fontSize: typography.sizes.xs },
  rowName: { flex: 1, color: colors.ink, fontWeight: typography.weights.medium },
  teamBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    maxWidth: 92,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.pill,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  teamDot: { width: 7, height: 7, borderRadius: 4 },
  teamDotLg: { width: 12, height: 12, borderRadius: 6 },
  teamBadgeText: { color: colors.inkMuted, fontSize: typography.sizes.xs },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  streakText: { color: '#F97316', fontWeight: typography.weights.semibold, fontSize: typography.sizes.xs },
  pointsRow: { color: colors.primaryDark, fontWeight: typography.weights.bold },
  deptMeta: { color: colors.inkSubtle, fontSize: typography.sizes.xs },

  // Sticky me-footer
  meFooter: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    bottom: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.primary,
    borderRadius: radius.xl,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    shadowColor: colors.primary,
    shadowOpacity: 0.3,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  meAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  meAvatarText: { color: colors.primary, fontWeight: typography.weights.bold },
  meLabel: { color: '#fff', fontWeight: typography.weights.bold, fontSize: typography.sizes.md },
  meStreakRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  meStreakText: { color: '#fff', opacity: 0.9, fontSize: typography.sizes.xs, fontWeight: typography.weights.medium },
  mePoints: {
    color: '#fff',
    fontWeight: typography.weights.bold,
    fontSize: typography.sizes.lg,
  },
});
