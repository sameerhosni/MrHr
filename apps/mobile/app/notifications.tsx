import { useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { router } from 'expo-router';
import { colors, radius, spacing, typography } from '../lib/theme';
import { ScreenHeader } from '../components/ScreenHeader';
import { api } from '../lib/api';
import { useCompanySocket } from '../lib/realtime';
import { useAuth } from '../lib/auth';

type Notif = {
  id: string;
  kind: string;
  channel: string;
  subject?: string | null;
  body: string;
  relatedType?: string | null;
  relatedId?: string | null;
  metadata?: any;
  actor?: { id: string; name: string; email: string } | null;
  readAt: string | null;
  createdAt: string;
};

type RequestItem = {
  _id: string;
  type: string;
  status?: string;
  payload?: Record<string, unknown>;
  decisionNote?: string | null;
};

const ICON_BY_KIND: Record<string, any> = {
  request_new: 'mail-unread-outline',
  request_decided: 'checkmark-done-outline',
  attendance_check_in: 'log-in-outline',
  attendance_check_out: 'log-out-outline',
  attendance_check_out_early: 'warning-outline',
  invite_created: 'person-add-outline',
  biometric_enrolled: 'shield-checkmark-outline',
  system: 'information-circle-outline',
};

const REQUEST_LABEL_BY_TYPE: Record<string, string> = {
  leave: 'Leave request',
  absence: 'Absence report',
  swap: 'Shift-swap request',
  early_release: 'Early-release request',
  gps_mismatch: 'GPS-mismatch request',
  contact: 'Message',
};

function relativeTime(iso: string, t: (key: string, opts?: any) => string): string {
  const ms = Date.now() - new Date(iso).getTime();
  const min = Math.round(ms / 60_000);
  if (min < 1) return t('notifications.just_now');
  if (min < 60) return t('notifications.minutes_ago', { n: min });
  const h = Math.round(min / 60);
  if (h < 24) return t('notifications.hours_ago', { n: h });
  return t('notifications.days_ago', { n: Math.round(h / 24) });
}

function formatRequestDate(value: unknown) {
  if (typeof value !== 'string' || !value.trim()) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatRequestTime(value: unknown) {
  if (typeof value !== 'string' || !value.trim()) return null;
  const parsed = new Date(value);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return value;
}

function textValue(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

function truncate(value: string, max = 110) {
  return value.length > max ? `${value.slice(0, max - 1)}...` : value;
}

function withRelatedRequest(n: Notif, request?: RequestItem | null): Notif {
  if (!request) return n;
  return {
    ...n,
    metadata: {
      ...(n.metadata ?? {}),
      type: n.metadata?.type ?? request.type,
      status: n.metadata?.status ?? request.status,
      payload: n.metadata?.payload ?? request.payload ?? {},
      decisionNote: n.metadata?.decisionNote ?? request.decisionNote ?? null,
    },
  };
}

function requestDetailsFromMetadata(n: Notif) {
  if (n.kind !== 'request_new' && n.kind !== 'request_decided') return null;
  const type = n.metadata?.type;
  const payload = n.metadata?.payload ?? {};
  const fallbackSummary = textValue(n.metadata?.summary);
  const reason = truncate(textValue(payload.reason));

  if (type === 'leave') {
    const leaveType = textValue(payload.type).replace(/_/g, ' ') || 'leave';
    const start = formatRequestDate(payload.startDate);
    const end = formatRequestDate(payload.endDate);
    if (!start && !end && !reason && !textValue(payload.type)) return fallbackSummary || null;
    return [
      `Type: ${leaveType}`,
      start ? `From: ${start}` : null,
      end ? `To: ${end}` : null,
      reason ? `Reason: ${reason}` : null,
    ]
      .filter(Boolean)
      .join(' | ');
  }

  if (type === 'absence') {
    const date = formatRequestDate(payload.date);
    if (!date && !reason) return fallbackSummary || null;
    return [date ? `Date: ${date}` : null, reason ? `Reason: ${reason}` : null].filter(Boolean).join(' | ');
  }

  if (type === 'swap') {
    const date = formatRequestDate(payload.attendanceDate);
    const swapWith = textValue(payload.swapWithUserId);
    if (!date && !swapWith && !reason) return fallbackSummary || null;
    return [
      date ? `Shift date: ${date}` : null,
      swapWith ? `Swap with: ${swapWith}` : null,
      reason ? `Reason: ${reason}` : null,
    ]
      .filter(Boolean)
      .join(' | ');
  }

  if (type === 'early_release') {
    const time = formatRequestTime(payload.requestedReleaseTime);
    if (!time && !reason) return fallbackSummary || null;
    return [time ? `Requested time: ${time}` : null, reason ? `Reason: ${reason}` : null]
      .filter(Boolean)
      .join(' | ');
  }

  if (type === 'gps_mismatch') {
    const shift = textValue(n.metadata?.shift) || textValue(payload.shiftName);
    const distance = n.metadata?.distanceMetres ?? payload.distanceMetres;
    if (!shift && distance == null && !reason) return fallbackSummary || null;
    return [
      shift ? `Shift: ${shift}` : null,
      distance != null ? `Distance: ${distance}m` : null,
      reason ? `Reason: ${reason}` : null,
    ]
      .filter(Boolean)
      .join(' | ');
  }

  if (type === 'contact') {
    const subject = truncate(textValue(payload.subject));
    const message = truncate(textValue(payload.message));
    if (!subject && !message) return fallbackSummary || null;
    return [subject ? `Subject: ${subject}` : null, message ? `Message: ${message}` : null].filter(Boolean).join(' | ');
  }

  return null;
}

function notificationBody(n: Notif) {
  const details = requestDetailsFromMetadata(n);
  if (!details) return n.body;

  if (n.kind === 'request_decided') {
    const status = textValue(n.metadata?.status) || 'decided';
    const note = truncate(textValue(n.metadata?.decisionNote));
    const requestLabel = REQUEST_LABEL_BY_TYPE[textValue(n.metadata?.type)] ?? 'Request';
    return `${requestLabel} ${status}. ${details}${note ? ` | Note: ${note}` : ''}`;
  }

  return `${n.actor?.name ?? n.metadata?.requesterName ?? 'Someone'} filed ${n.subject ?? 'a request'}. ${details}`;
}

export default function NotificationsScreen() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const user = useAuth((s) => s.user);
  const userId = user?.id;
  const canViewApprovals = user?.role === 'admin' || user?.role === 'manager';

  const { data, refetch, isFetching } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => api<{ items: Notif[] }>('/api/notifications?limit=50'),
  });
  const items = data?.items ?? [];
  const needsOwnRequests = items.some((n) => n.kind === 'request_decided' && n.relatedType === 'Request' && n.relatedId);

  const { data: ownRequestsData } = useQuery({
    queryKey: ['notification-own-requests'],
    queryFn: () => api<{ items: RequestItem[] }>('/api/requests/mine'),
    enabled: needsOwnRequests,
  });
  const ownRequestById = new Map((ownRequestsData?.items ?? []).map((request) => [request._id, request]));

  const markRead = useMutation({
    mutationFn: (id: string) => api(`/api/notifications/${id}/read`, { method: 'POST' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notifications'] });
      qc.invalidateQueries({ queryKey: ['notifications-unread'] });
    },
  });

  const markAll = useMutation({
    mutationFn: () => api('/api/notifications/read-all', { method: 'POST' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notifications'] });
      qc.invalidateQueries({ queryKey: ['notifications-unread'] });
    },
  });

  // Live updates: when the server emits notification:new for me, refetch.
  useCompanySocket({
    'notification:new': (payload: any) => {
      if (!userId || (payload?.recipients ?? []).includes(userId)) {
        qc.invalidateQueries({ queryKey: ['notifications'] });
        qc.invalidateQueries({ queryKey: ['notifications-unread'] });
        qc.invalidateQueries({ queryKey: ['notification-own-requests'] });
      }
    },
  });

  const onRowPress = useCallback(
    (n: Notif) => {
      if (!n.readAt) markRead.mutate(n.id);
      if (n.relatedType === 'Request' && canViewApprovals) router.push('/approvals' as any);
    },
    [canViewApprovals, markRead],
  );

  const hasUnread = items.some((n) => !n.readAt);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surfaceAlt }}>
      <ScreenHeader title={t('notifications.title')} />
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={isFetching} onRefresh={() => refetch()} />}
      >
        {hasUnread && (
          <Pressable
            onPress={() => markAll.mutate()}
            style={styles.markAll}
            disabled={markAll.isPending}
          >
            <Ionicons name="checkmark-done" size={16} color={colors.primary} />
            <Text style={styles.markAllText}>{t('notifications.markAllRead')}</Text>
          </Pressable>
        )}

        {items.length === 0 && (
          <View style={styles.empty}>
            <Ionicons name="notifications-outline" size={48} color={colors.inkSubtle} />
            <Text style={styles.emptyText}>{t('notifications.empty')}</Text>
          </View>
        )}

        {items.map((n) => {
          const displayNotification = withRelatedRequest(n, n.relatedId ? ownRequestById.get(n.relatedId) : null);
          const unread = !n.readAt;
          const icon = ICON_BY_KIND[displayNotification.kind] ?? 'notifications-outline';
          const kindLabel = t(`notifications.kind.${displayNotification.kind}`, { defaultValue: displayNotification.kind });
          const body = notificationBody(displayNotification);
          return (
            <Pressable key={n.id} onPress={() => onRowPress(displayNotification)} style={[styles.row, unread && styles.rowUnread]}>
              <View style={[styles.iconWrap, unread && styles.iconWrapUnread]}>
                <Ionicons name={icon} size={20} color={unread ? '#fff' : colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <View style={styles.rowHeader}>
                  <Text style={styles.kind}>{kindLabel}</Text>
                  <Text style={styles.time}>{relativeTime(n.createdAt, t)}</Text>
                </View>
                {displayNotification.subject && <Text style={styles.subject}>{displayNotification.subject}</Text>}
                <Text style={styles.body} numberOfLines={3}>
                  {body}
                </Text>
                {displayNotification.actor && <Text style={styles.actor}>- {displayNotification.actor.name}</Text>}
              </View>
              {unread && <View style={styles.dot} />}
            </Pressable>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.sm, paddingBottom: spacing.xxl },
  markAll: {
    flexDirection: 'row',
    alignSelf: 'flex-end',
    gap: 4,
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  markAllText: { color: colors.primary, fontSize: typography.sizes.sm, fontWeight: typography.weights.semibold },
  empty: {
    alignItems: 'center',
    paddingVertical: spacing.xxl,
    gap: spacing.md,
  },
  emptyText: { color: colors.inkMuted, fontSize: typography.sizes.md },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    backgroundColor: '#fff',
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rowUnread: { backgroundColor: '#FFFFFF', borderColor: colors.primaryLight, borderLeftWidth: 4, borderLeftColor: colors.primary },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapUnread: { backgroundColor: colors.primary },
  rowHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  kind: { fontSize: typography.sizes.xs, color: colors.primary, fontWeight: typography.weights.bold, textTransform: 'uppercase', letterSpacing: 0.5 },
  time: { fontSize: typography.sizes.xs, color: colors.inkSubtle },
  subject: { fontSize: typography.sizes.md, color: colors.ink, fontWeight: typography.weights.semibold, marginTop: 2 },
  body: { fontSize: typography.sizes.sm, color: colors.inkMuted, marginTop: 2 },
  actor: { fontSize: typography.sizes.xs, color: colors.inkSubtle, marginTop: 4 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary, marginTop: 12 },
});
