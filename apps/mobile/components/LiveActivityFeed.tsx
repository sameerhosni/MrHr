import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { colors, radius, spacing, typography } from '../lib/theme';
import { useCompanySocket } from '../lib/realtime';

/**
 * Live company-wide activity feed — ported from Replit Pendul
 * `LiveActivityFeed.tsx`. Subscribes to socket events that already exist
 * (attendance:check-in, attendance:check-out) and prepends them to a
 * rolling list. Shows up-to-8 most recent rows + a "LIVE" status pill +
 * an "active now" count derived from the in/out delta in the buffer.
 */

type Kind = 'checkin' | 'checkout' | 'late' | 'biometric' | 'milestone' | 'absence';
type LiveStatus = 'open' | 'connecting' | 'error' | 'offline';

type LiveEvent = {
  id: string;
  kind: Kind;
  employeeName: string;
  department?: string;
  location?: string;
  message?: string;
  timestamp: string;
};

const KIND_META: Record<Kind, { icon: keyof typeof Ionicons.glyphMap; color: string; bg: string; labelKey: string }> = {
  checkin: { icon: 'log-in-outline', color: '#10B981', bg: '#10B98118', labelKey: 'live.kinds.checkin' },
  checkout: { icon: 'log-out-outline', color: '#6366F1', bg: '#6366F118', labelKey: 'live.kinds.checkout' },
  late: { icon: 'alert-circle-outline', color: '#F59E0B', bg: '#F59E0B18', labelKey: 'live.kinds.late' },
  biometric: { icon: 'shield-outline', color: '#0EA5E9', bg: '#0EA5E918', labelKey: 'live.kinds.biometric' },
  milestone: { icon: 'trophy-outline', color: '#A855F7', bg: '#A855F718', labelKey: 'live.kinds.milestone' },
  absence: { icon: 'person-remove-outline', color: '#EF4444', bg: '#EF444418', labelKey: 'live.kinds.absence' },
};

function timeAgo(iso: string, t: (key: string, options?: any) => string): string {
  const diff = Math.max(0, Date.now() - new Date(iso).getTime());
  if (diff < 60_000) return t('live.secondsAgo', { count: Math.max(1, Math.floor(diff / 1000)) });
  if (diff < 3_600_000) return t('live.minutesAgo', { count: Math.floor(diff / 60_000) });
  return t('live.hoursAgo', { count: Math.floor(diff / 3_600_000) });
}

function StatusDot({ status }: { status: LiveStatus }) {
  const { t } = useTranslation();
  const color =
    status === 'open' ? '#10B981' : status === 'connecting' ? '#F59E0B' : status === 'error' ? '#EF4444' : '#94A3B8';
  const label =
    status === 'open' ? t('live.statusLive') : status === 'connecting' ? t('live.statusConnecting') : status === 'error' ? t('live.statusError') : t('live.statusOffline');
  return (
    <View style={[styles.statusChip, { backgroundColor: `${color}18` }]}>
      <View style={[styles.statusDot, { backgroundColor: color }]} />
      <Text style={[styles.statusText, { color }]}>{label}</Text>
    </View>
  );
}

function EventRow({ ev, isLast }: { ev: LiveEvent; isLast: boolean }) {
  const { t } = useTranslation();
  const meta = KIND_META[ev.kind];
  const label = t(meta.labelKey);
  return (
    <View style={[styles.row, !isLast && { borderBottomColor: colors.border, borderBottomWidth: 1 }]}>
      <View style={[styles.rowIcon, { backgroundColor: meta.bg }]}>
        <Ionicons name={meta.icon} size={14} color={meta.color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowMessage} numberOfLines={2}>
          {ev.message ?? `${ev.employeeName} · ${label}`}
        </Text>
        <Text style={styles.rowSub}>
          {ev.department ? `${ev.department} · ` : ''}
          {ev.location ? `${ev.location} · ` : ''}
          {timeAgo(ev.timestamp, t)}
        </Text>
      </View>
      <View style={[styles.kindPill, { backgroundColor: meta.bg }]}>
        <Text style={[styles.kindPillText, { color: meta.color }]}>{label}</Text>
      </View>
    </View>
  );
}

export function LiveActivityFeed({ enabled = true, max = 8 }: { enabled?: boolean; max?: number }) {
  const { t } = useTranslation();
  const [events, setEvents] = useState<LiveEvent[]>([]);
  const [status, setStatus] = useState<LiveStatus>('connecting');

  useCompanySocket(
    enabled
      ? {
          'attendance:check-in': (payload: any) => {
            setStatus('open');
            const ev: LiveEvent = {
              id: `${payload?.attendanceId ?? Date.now()}-in`,
              kind: 'checkin',
              employeeName: payload?.employeeName ?? '—',
              department: payload?.team,
              location: payload?.locationLabel,
              timestamp: payload?.at ?? new Date().toISOString(),
            };
            setEvents((prev) => [ev, ...prev].slice(0, max));
          },
          'attendance:check-out': (payload: any) => {
            setStatus('open');
            const ev: LiveEvent = {
              id: `${payload?.attendanceId ?? Date.now()}-out`,
              kind: 'checkout',
              employeeName: payload?.employeeName ?? '—',
              department: payload?.team,
              location: payload?.locationLabel,
              timestamp: payload?.at ?? new Date().toISOString(),
            };
            setEvents((prev) => [ev, ...prev].slice(0, max));
          },
        }
      : {},
  );

  // Active-now count = (check-ins minus check-outs) per employee in the buffer
  const activeCount = (() => {
    const inOut = new Map<string, 'in' | 'out'>();
    for (const e of [...events].reverse()) {
      if (e.kind === 'checkin') inOut.set(e.employeeName, 'in');
      if (e.kind === 'checkout') inOut.set(e.employeeName, 'out');
    }
    let count = 0;
    inOut.forEach((v) => {
      if (v === 'in') count++;
    });
    return count;
  })();

  return (
    <View>
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <Text style={styles.title}>{t('live.title', { defaultValue: 'Live Activity' })}</Text>
          <StatusDot status={status} />
        </View>
        <View style={styles.activeChip}>
          <Ionicons name="people" size={13} color={colors.inkMuted} />
          <Text style={styles.activeChipText}>
            {t('live.activeCount', { count: activeCount, defaultValue: `${activeCount} active` })}
          </Text>
        </View>
      </View>

      <View style={styles.card}>
        {events.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="radio-outline" size={28} color={colors.inkSubtle} />
            <Text style={styles.emptyText}>
              {status === 'open'
                ? t('live.waiting', { defaultValue: 'Waiting for activity…' })
                : t('live.connecting', { defaultValue: 'Connecting to live feed…' })}
            </Text>
          </View>
        ) : (
          events.slice(0, max).map((ev, i, arr) => (
            <EventRow key={ev.id} ev={ev} isLast={i === arr.length - 1} />
          ))
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    marginBottom: 6,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { fontSize: 16, fontWeight: '800', color: colors.ink },
  statusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  activeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
  },
  activeChipText: { fontSize: 11, fontWeight: '700', color: colors.inkMuted },
  card: {
    backgroundColor: '#fff',
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 16,
    overflow: 'hidden',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 },
  rowIcon: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  rowMessage: { fontSize: 13, fontWeight: '600', color: colors.ink },
  rowSub: { fontSize: 11, color: colors.inkMuted, marginTop: 2 },
  kindPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  kindPillText: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase' },
  empty: { alignItems: 'center', gap: 8, paddingVertical: 28 },
  emptyText: { fontSize: typography.sizes.xs, color: colors.inkMuted },
});
