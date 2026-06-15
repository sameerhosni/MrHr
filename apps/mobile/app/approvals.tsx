import { useEffect } from 'react';
import { ScrollView, StyleSheet, Text, View, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { colors, radius, spacing, typography } from '../lib/theme';
import { ScreenHeader } from '../components/ScreenHeader';
import { Button } from '../components/Button';
import { useAuth } from '../lib/auth';
import { api } from '../lib/api';
import { useCompanySocket } from '../lib/realtime';

type Request = {
  _id: string;
  type: string;
  payload: Record<string, unknown>;
  createdAt: string;
  userId?: {
    name: string;
    email: string;
    teamId?: {
      name?: string;
      nameEn?: string;
      color?: string;
    } | null;
  };
};

type Props = {
  request: Request;
  onRefresh: () => void;
};

type Detail = {
  label: string;
  value: string;
};

const DETAIL_LABELS: Record<string, string> = {
  type: 'Leave type',
  startDate: 'Start date',
  endDate: 'End date',
  date: 'Date',
  attendanceDate: 'Shift date',
  attendanceId: 'Attendance',
  swapWithUserId: 'Swap with',
  reason: 'Reason',
  message: 'Message',
};

function titleize(value: string) {
  return value
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function formatValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return '-';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) return value.map(formatValue).join(', ');
  return Object.entries(value as Record<string, unknown>)
    .map(([key, item]) => `${titleize(key)}: ${formatValue(item)}`)
    .join('\n');
}

function getRequestDetails(request: Request): Detail[] {
  const preferredByType: Record<string, string[]> = {
    leave: ['type', 'startDate', 'endDate', 'reason'],
    absence: ['date', 'reason'],
    early_release: ['attendanceId', 'reason'],
    swap: ['attendanceDate', 'swapWithUserId', 'reason'],
    contact: ['message'],
  };
  const preferred = preferredByType[request.type] ?? [];
  const orderedKeys = [
    ...preferred.filter((key) => key in request.payload),
    ...Object.keys(request.payload).filter((key) => !preferred.includes(key)),
  ];

  return orderedKeys.map((key) => ({
    label: DETAIL_LABELS[key] ?? titleize(key),
    value: formatValue(request.payload[key]),
  }));
}

function RequestCard({ request, onRefresh }: Props) {
  const { t } = useTranslation();
  const decide = useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'approve' | 'reject' }) =>
      api(`/api/requests/${id}/decide`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      }),
    onSuccess: (_data, variables) => {
      Alert.alert(t('approvals.successTitle'), t(`approvals.${variables.action}Success`));
      onRefresh();
    },
    onError: (e: any) => {
      Alert.alert(t('common.error'), e.message ?? t('approvals.decisionError'));
    },
  });

  const typeLabel = request.type.replace('_', ' ');
  const createdDate = new Date(request.createdAt).toLocaleString();
  const isApproving = decide.isPending && decide.variables?.action === 'approve';
  const isRejecting = decide.isPending && decide.variables?.action === 'reject';
  const details = getRequestDetails(request);

  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.type}>{typeLabel}</Text>
        <Text style={styles.date}>{createdDate}</Text>
      </View>
      <Text style={styles.user}>{request.userId?.name ?? t('approvals.unknownUser')}</Text>
      {!!request.userId?.email && <Text style={styles.email}>{request.userId.email}</Text>}
      {!!request.userId?.teamId && (
        <View style={styles.teamPill}>
          <View style={[styles.teamDot, { backgroundColor: request.userId.teamId.color ?? colors.primary }]} />
          <Text style={styles.teamText}>{request.userId.teamId.nameEn ?? request.userId.teamId.name}</Text>
        </View>
      )}
      <View style={styles.payloadContainer}>
        <Text style={styles.payloadLabel}>{t('approvals.details')}</Text>
        {details.map((detail) => (
          <View key={detail.label} style={styles.detailRow}>
            <Text style={styles.detailLabel}>{detail.label}</Text>
            <Text style={styles.detailValue}>{detail.value}</Text>
          </View>
        ))}
      </View>
      <View style={styles.actions}>
        <Button
          title={t('approvals.reject')}
          onPress={() => decide.mutate({ id: request._id, action: 'reject' })}
          variant="secondary"
          loading={isRejecting}
          disabled={decide.isPending}
          style={styles.rejectButton}
        />
        <Button
          title={t('approvals.approve')}
          onPress={() => decide.mutate({ id: request._id, action: 'approve' })}
          loading={isApproving}
          disabled={decide.isPending}
          style={styles.actionButton}
        />
      </View>
    </View>
  );
}

export default function Approvals() {
  const { user, ready } = useAuth();
  const queryClient = useQueryClient();
  const router = useRouter();
  const { t } = useTranslation();
  const canViewApprovals = user?.role === 'admin' || user?.role === 'manager';

  const refreshApprovalState = () => {
    queryClient.invalidateQueries({ queryKey: ['pending'] });
    queryClient.invalidateQueries({ queryKey: ['notifications'] });
    queryClient.invalidateQueries({ queryKey: ['notifications-unread'] });
  };

  useCompanySocket({
    'request:new': refreshApprovalState,
    'request:decided': refreshApprovalState,
    'notification:new': (payload: any) => {
      if (!user?.id || (payload?.recipients ?? []).includes(user.id)) refreshApprovalState();
    },
  });

  useEffect(() => {
    if (!ready) return;
    if (!user) router.replace('/welcome');
    else if (!canViewApprovals) router.replace('/(tabs)/menu');
  }, [canViewApprovals, ready, router, user]);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['pending'],
    queryFn: () => api<{ items: Request[] }>('/api/requests/pending'),
    refetchInterval: 15000, // Refetch every 15 seconds
    enabled: canViewApprovals,
  });

  const requests = data?.items ?? [];

  if (!ready || !canViewApprovals) {
    return (
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title={t('approvals.title')} />
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (isLoading) {
    return (
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title={t('approvals.title')} />
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title={t('approvals.title')} />
        <View style={styles.container}>
          <View style={styles.empty}>
            <Text style={styles.emptyText}>{t('approvals.loadError')}</Text>
            <Button title={t('common.retry')} variant="secondary" onPress={() => refetch()} />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader title={t('approvals.pendingTitle', { count: requests.length })} />
      <ScrollView contentContainerStyle={styles.container}>
        {requests.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>{t('approvals.emptyTitle')}</Text>
            <Text style={styles.emptySubtext}>{t('approvals.emptyBody')}</Text>
          </View>
        ) : (
          requests.map((request) => (
            <RequestCard
              key={request._id}
              request={request}
              onRefresh={refreshApprovalState}
            />
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.surfaceAlt,
  },
  container: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: radius.xl,
    padding: spacing.lg,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  type: {
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.bold,
    color: colors.ink,
    textTransform: 'capitalize',
  },
  date: {
    fontSize: typography.sizes.sm,
    color: colors.inkMuted,
  },
  user: {
    fontSize: typography.sizes.md,
    fontWeight: typography.weights.semibold,
    color: colors.ink,
    marginBottom: spacing.xs,
  },
  email: {
    fontSize: typography.sizes.sm,
    color: colors.inkMuted,
    marginBottom: spacing.md,
  },
  teamPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    marginBottom: spacing.md,
  },
  teamDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  teamText: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.semibold,
    color: colors.inkMuted,
  },
  payloadContainer: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  payloadLabel: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.semibold,
    color: colors.inkMuted,
    marginBottom: spacing.sm,
    textTransform: 'uppercase',
  },
  detailRow: {
    paddingVertical: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: 2,
  },
  detailLabel: {
    fontSize: typography.sizes.xs,
    color: colors.inkSubtle,
    fontWeight: typography.weights.medium,
  },
  detailValue: {
    fontSize: typography.sizes.sm,
    color: colors.ink,
    fontWeight: typography.weights.medium,
    lineHeight: 20,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  rejectButton: {
    flex: 1,
  },
  actionButton: {
    flex: 1,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  empty: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: spacing.xl * 2,
  },
  emptyText: {
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.medium,
    color: colors.inkMuted,
    textAlign: 'center',
  },
  emptySubtext: {
    fontSize: typography.sizes.sm,
    color: colors.inkSubtle,
    textAlign: 'center',
    marginTop: spacing.sm,
  },
});
