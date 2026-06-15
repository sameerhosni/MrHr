import { useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Linking, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { colors, radius, spacing, typography } from '../lib/theme';
import { ScreenHeader } from '../components/ScreenHeader';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';

type Team = {
  id: string;
  name: string;
  nameEn?: string;
  description?: string;
  manager: { id: string; name: string; email: string } | null;
  color: string;
  active: boolean;
};

type TeamListItem = {
  _id: string;
  name: string;
  nameEn?: string;
  description?: string;
  manager?: { _id: string; name: string; email: string } | null;
  color: string;
  active: boolean;
  memberCount: number;
};

type Member = {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: string;
  checkedIn: string | null;
  checkOut: string | null;
  isOnShift: boolean;
  totalPoints: number;
  streakDays: number;
};

type MyTeamResponse = { team: Team | null; members: Member[] };

export default function MyTeam() {
  const { t } = useTranslation();
  const user = useAuth((s) => s.user);
  const isAdmin = user?.role === 'admin';
  const { data, isLoading, refetch } = useQuery({
    queryKey: ['my-team'],
    queryFn: () => api<MyTeamResponse>('/api/teams/me'),
    enabled: !isAdmin,
  });
  const teamsQuery = useQuery({
    queryKey: ['teams', 'mobile-admin', true],
    queryFn: () => api<{ items: TeamListItem[] }>('/api/teams?includeInactive=true'),
    enabled: isAdmin,
  });
  const team = data?.team ?? null;
  const members = data?.members ?? [];
  const teams = teamsQuery.data?.items ?? [];
  const stats = useMemo(
    () => ({
      members: members.length,
      activeNow: members.filter((member) => member.isOnShift).length,
      avgPoints: members.length
        ? Math.round(members.reduce((sum, member) => sum + member.totalPoints, 0) / members.length)
        : 0,
    }),
    [members],
  );

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader title={t('team.title')} />
      <ScrollView contentContainerStyle={styles.container}>
        {isAdmin ? (
          <>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>{t('team.allTeams')}</Text>
              <Pressable onPress={() => void teamsQuery.refetch()} hitSlop={10}>
                <Ionicons name="refresh" size={20} color={colors.primary} />
              </Pressable>
            </View>
            {teamsQuery.isLoading ? (
              <Text style={styles.empty}>{t('common.loading')}</Text>
            ) : teams.length === 0 ? (
              <View style={styles.emptyCard}>
                <Ionicons name="people-outline" size={40} color={colors.inkSubtle} />
                <Text style={styles.emptyTitle}>{t('team.noTeamsTitle')}</Text>
                <Text style={styles.empty}>{t('team.noTeamsBody')}</Text>
              </View>
            ) : (
              <View style={{ gap: spacing.sm }}>
                {teams.map((item) => (
                  <TeamListCard key={item._id} team={item} />
                ))}
              </View>
            )}
          </>
        ) : isLoading ? (
          <Text style={styles.empty}>{t('common.loading')}</Text>
        ) : !team ? (
          <View style={styles.emptyCard}>
            <Ionicons name="people-outline" size={40} color={colors.inkSubtle} />
            <Text style={styles.emptyTitle}>{t('team.noTeamTitle')}</Text>
            <Text style={styles.empty}>{t('team.noTeamBody')}</Text>
          </View>
        ) : (
          <>
            <View style={[styles.hero, { borderTopColor: team.color }]}>
              <View style={[styles.teamIcon, { backgroundColor: team.color }]}>
                <Ionicons name="people" size={28} color="#fff" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.teamName}>{team.name}</Text>
                {!!team.nameEn && <Text style={styles.teamSub}>{team.nameEn}</Text>}
                {!!team.description && <Text style={styles.description}>{team.description}</Text>}
              </View>
            </View>

            <View style={styles.statsRow}>
              <Stat label={t('team.members')} value={stats.members} />
              <Stat label={t('team.activeNow')} value={stats.activeNow} accent="text" />
              <Stat label={t('team.avgPoints')} value={stats.avgPoints} />
            </View>

            <View style={styles.managerCard}>
              <Ionicons name="person-circle-outline" size={28} color={colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.kicker}>{t('team.manager')}</Text>
                <Text style={styles.managerName}>{team.manager?.name ?? t('team.unassigned')}</Text>
                {!!team.manager?.email && <Text style={styles.meta}>{team.manager.email}</Text>}
              </View>
            </View>

            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>{t('team.members')}</Text>
              <Pressable onPress={() => void refetch()} hitSlop={10}>
                <Ionicons name="refresh" size={20} color={colors.primary} />
              </Pressable>
            </View>

            <View style={{ gap: spacing.sm }}>
              {members.map((member) => (
                <MemberCard key={member.id} member={member} />
              ))}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function TeamListCard({ team }: { team: TeamListItem }) {
  const { t } = useTranslation();

  return (
    <View style={[styles.teamListCard, { borderLeftColor: team.color }]}>
      <View style={[styles.smallTeamIcon, { backgroundColor: team.color }]}>
        <Ionicons name="people" size={20} color="#fff" />
      </View>
      <View style={{ flex: 1 }}>
        <View style={styles.teamListTitleRow}>
          <Text style={styles.teamListName}>{team.name}</Text>
          <Text style={[styles.statusPill, !team.active && styles.statusPillInactive]}>
            {team.active ? t('team.active') : t('team.archived')}
          </Text>
        </View>
        {!!team.nameEn && <Text style={styles.meta}>{team.nameEn}</Text>}
        <Text style={styles.meta}>
          {t('team.memberCount', { count: team.memberCount })} · {team.manager?.name ?? t('team.unassigned')}
        </Text>
      </View>
    </View>
  );
}

function Stat({ label, value, accent }: { label: string; value: number; accent?: 'text' }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, accent === 'text' && { color: colors.success }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function MemberCard({ member }: { member: Member }) {
  const { t } = useTranslation();
  const initials = member.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
  const checkedInAt = member.checkedIn ? new Date(member.checkedIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : null;

  async function callMember() {
    if (!member.phone) {
      Alert.alert(t('team.noPhoneTitle'), t('team.noPhoneBody'));
      return;
    }
    await Linking.openURL(`tel:${member.phone}`);
  }

  async function messageMember() {
    if (!member.phone) {
      Alert.alert(t('team.noPhoneTitle'), t('team.noPhoneBody'));
      return;
    }
    await Linking.openURL(`sms:${member.phone}`);
  }

  return (
    <View style={styles.memberCard}>
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{initials || '–'}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <View style={styles.memberTitleRow}>
          <Text style={styles.memberName}>{member.name}</Text>
          <Text style={styles.role}>{member.role}</Text>
        </View>
        <Text style={styles.meta}>{member.email}</Text>
        <View style={styles.attendance}>
          <Ionicons
            name={member.isOnShift ? 'checkmark-circle' : 'time-outline'}
            size={15}
            color={member.isOnShift ? colors.success : colors.inkSubtle}
          />
          <Text style={styles.attendanceText}>
            {member.isOnShift && checkedInAt
              ? t('team.checkedInAt', { time: checkedInAt })
              : t('team.notCheckedIn')}
          </Text>
        </View>
      </View>
      <View style={styles.actions}>
        <Pressable onPress={messageMember} style={styles.iconButton}>
          <Ionicons name="chatbubble-outline" size={18} color={colors.primary} />
        </Pressable>
        <Pressable onPress={callMember} style={styles.iconButton}>
          <Ionicons name="call-outline" size={18} color={colors.primary} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surfaceAlt },
  container: { padding: spacing.lg, gap: spacing.lg },
  hero: {
    flexDirection: 'row',
    gap: spacing.md,
    backgroundColor: '#fff',
    borderRadius: radius.xl,
    borderTopWidth: 6,
    padding: spacing.lg,
  },
  teamIcon: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  teamName: { fontSize: typography.sizes.xl, fontWeight: typography.weights.bold, color: colors.ink },
  teamSub: { color: colors.inkMuted, fontSize: typography.sizes.sm, marginTop: 2 },
  description: { color: colors.inkMuted, fontSize: typography.sizes.sm, marginTop: spacing.sm },
  statsRow: { flexDirection: 'row', gap: spacing.sm },
  stat: { flex: 1, backgroundColor: '#fff', borderRadius: radius.lg, padding: spacing.md, alignItems: 'center' },
  statValue: { fontSize: typography.sizes.xl, fontWeight: typography.weights.bold, color: colors.primary },
  statLabel: { fontSize: typography.sizes.xs, color: colors.inkSubtle, marginTop: 2 },
  managerCard: { flexDirection: 'row', gap: spacing.md, backgroundColor: '#fff', borderRadius: radius.xl, padding: spacing.lg },
  kicker: { color: colors.inkSubtle, fontSize: typography.sizes.xs, fontWeight: typography.weights.semibold },
  managerName: { color: colors.ink, fontSize: typography.sizes.md, fontWeight: typography.weights.bold, marginTop: 2 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { fontSize: typography.sizes.md, fontWeight: typography.weights.semibold, color: colors.ink },
  memberCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: '#fff', borderRadius: radius.lg, padding: spacing.md },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.primary, fontWeight: typography.weights.bold, fontSize: typography.sizes.sm },
  memberTitleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  memberName: { color: colors.ink, fontWeight: typography.weights.bold, flex: 1 },
  role: { color: colors.primary, fontSize: typography.sizes.xs, fontWeight: typography.weights.semibold, textTransform: 'capitalize' },
  meta: { color: colors.inkMuted, fontSize: typography.sizes.xs, marginTop: 2 },
  teamListCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: '#fff', borderRadius: radius.lg, borderLeftWidth: 5, padding: spacing.md },
  smallTeamIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  teamListTitleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  teamListName: { color: colors.ink, fontWeight: typography.weights.bold, flex: 1 },
  statusPill: { color: colors.success, fontSize: typography.sizes.xs, fontWeight: typography.weights.semibold },
  statusPillInactive: { color: colors.inkSubtle },
  attendance: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: spacing.xs },
  attendanceText: { color: colors.inkMuted, fontSize: typography.sizes.xs },
  actions: { flexDirection: 'row', gap: spacing.xs },
  iconButton: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  emptyCard: { backgroundColor: '#fff', borderRadius: radius.xl, padding: spacing.xl, alignItems: 'center', gap: spacing.sm },
  emptyTitle: { color: colors.ink, fontSize: typography.sizes.lg, fontWeight: typography.weights.bold },
  empty: { color: colors.inkMuted, textAlign: 'center' },
});
