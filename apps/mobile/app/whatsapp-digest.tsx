import { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  Switch,
  Pressable,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { colors, radius, spacing, typography } from '../lib/theme';
import { ScreenHeader } from '../components/ScreenHeader';
import { Button } from '../components/Button';
import { api } from '../lib/api';

type DigestConfig = {
  enabled: boolean;
  whatsappPhone: string | null;
  frequency: 'daily' | 'weekly';
  sendTime: string;
  weeklyDay: number; // 1=Mon..7=Sun
  lastSentAt: string | null;
};

type Notif = {
  _id: string;
  body: string;
  status: 'queued' | 'sent' | 'failed';
  sentAt: string | null;
  createdAt: string;
};

const TIMES = ['07:00', '08:00', '09:00', '12:00', '17:00'];
const DAY_KEYS: { value: number; key: string }[] = [
  { value: 1, key: 'mon' },
  { value: 2, key: 'tue' },
  { value: 3, key: 'wed' },
  { value: 4, key: 'thu' },
  { value: 5, key: 'fri' },
  { value: 6, key: 'sat' },
  { value: 7, key: 'sun' },
];

export default function WhatsappDigest() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ['digest-config'],
    queryFn: () => api<{ config: DigestConfig }>('/api/digest/config').then((r) => r.config),
  });
  const { data: archive } = useQuery({
    queryKey: ['digest-archive'],
    queryFn: () => api<{ items: Notif[] }>('/api/digest/recent').then((r) => r.items),
  });

  const [enabled, setEnabled] = useState(false);
  const [phone, setPhone] = useState('');
  const [frequency, setFrequency] = useState<'daily' | 'weekly'>('daily');
  const [sendTime, setSendTime] = useState('09:00');
  const [weeklyDay, setWeeklyDay] = useState(7);
  const [savedFlash, setSavedFlash] = useState(false);
  const [preview, setPreview] = useState<{ ar: string; en: string } | null>(null);

  useEffect(() => {
    if (!data) return;
    setEnabled(!!data.enabled);
    setPhone(data.whatsappPhone ?? '');
    setFrequency(data.frequency ?? 'daily');
    setSendTime(data.sendTime ?? '09:00');
    setWeeklyDay(data.weeklyDay ?? 7);
  }, [data]);

  const phoneValid = useMemo(() => {
    const p = phone.replace(/[\s()-]/g, '');
    return /^05\d{8}$/.test(p) || /^9665\d{8}$/.test(p) || /^\+\d{10,15}$/.test(p);
  }, [phone]);

  const save = useMutation({
    mutationFn: () =>
      api<{ config: DigestConfig }>('/api/digest/config', {
        method: 'PUT',
        body: JSON.stringify({
          enabled: enabled && phoneValid,
          whatsappPhone: phone || null,
          frequency,
          sendTime,
          weeklyDay,
        }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['digest-config'] });
      setSavedFlash(true);
      setTimeout(() => setSavedFlash(false), 1500);
    },
    onError: (e: any) => Alert.alert(t('common.error'), e.message),
  });

  const previewMut = useMutation({
    mutationFn: () =>
      api<{ bodies: { ar: string; en: string }; dispatched: boolean }>('/api/digest/preview', {
        method: 'POST',
        body: JSON.stringify({ send: enabled && phoneValid }),
      }),
    onSuccess: (r) => {
      setPreview(r.bodies);
      qc.invalidateQueries({ queryKey: ['digest-archive'] });
      if (r.dispatched) Alert.alert(t('digest.title'), t('digest.previewSent'));
    },
    onError: (e: any) => Alert.alert(t('common.error'), e.message),
  });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surfaceAlt }}>
      <ScreenHeader title={t('digest.title')} />
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.sub}>{t('digest.sub')}</Text>

        <View style={styles.card}>
          <View style={styles.toggleRow}>
            <Text style={styles.toggleLabel}>
              {enabled ? t('digest.toggleOn') : t('digest.toggleOff')}
            </Text>
            <Switch
              value={enabled}
              onValueChange={setEnabled}
              trackColor={{ true: colors.primary, false: colors.border }}
              thumbColor="#fff"
            />
          </View>

          <Text style={styles.label}>{t('digest.phoneLabel')}</Text>
          <TextInput
            value={phone}
            onChangeText={setPhone}
            placeholder="+9665XXXXXXXX"
            placeholderTextColor={colors.inkSubtle}
            keyboardType="phone-pad"
            style={[styles.input, !phoneValid && phone.length > 0 && styles.inputError]}
          />
          <Text style={styles.hint}>{t('digest.phoneHint')}</Text>

          <Text style={styles.label}>{t('digest.frequency')}</Text>
          <View style={styles.pillRow}>
            {(['daily', 'weekly'] as const).map((f) => (
              <Pressable
                key={f}
                onPress={() => setFrequency(f)}
                style={[styles.pill, frequency === f && styles.pillActive]}
              >
                <Text style={[styles.pillText, frequency === f && styles.pillTextActive]}>
                  {t(`digest.${f}`)}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.label}>{t('digest.sendTime')}</Text>
          <View style={styles.pillRow}>
            {TIMES.map((time) => (
              <Pressable
                key={time}
                onPress={() => setSendTime(time)}
                style={[styles.pill, sendTime === time && styles.pillActive]}
              >
                <Text style={[styles.pillText, sendTime === time && styles.pillTextActive]}>
                  {time}
                </Text>
              </Pressable>
            ))}
          </View>

          {frequency === 'weekly' && (
            <>
              <Text style={styles.label}>{t('digest.weeklyDay')}</Text>
              <View style={styles.pillRow}>
                {DAY_KEYS.map((d) => (
                  <Pressable
                    key={d.value}
                    onPress={() => setWeeklyDay(d.value)}
                    style={[styles.pill, weeklyDay === d.value && styles.pillActive]}
                  >
                    <Text style={[styles.pillText, weeklyDay === d.value && styles.pillTextActive]}>
                      {t(`digest.weekDays.${d.key}`)}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </>
          )}
        </View>

        <View style={styles.actionRow}>
          <Button
            title={save.isPending ? t('common.loading') : t('digest.save')}
            onPress={() => save.mutate()}
            loading={save.isPending}
            disabled={enabled && !phoneValid}
          />
          {savedFlash && (
            <Text style={styles.savedFlash}>
              <Ionicons name="checkmark-circle" size={14} color={colors.success} /> {t('digest.savedFlash')}
            </Text>
          )}
        </View>

        <Pressable
          onPress={() => previewMut.mutate()}
          disabled={previewMut.isPending}
          style={styles.previewBtn}
        >
          <Ionicons name="eye-outline" size={18} color={colors.primary} />
          <Text style={styles.previewBtnText}>
            {previewMut.isPending ? t('digest.previewing') : t('digest.preview')}
          </Text>
        </Pressable>

        {preview && (
          <View style={styles.previewCard}>
            <Text style={styles.label}>{t('digest.previewBody')}</Text>
            <Text style={styles.previewText}>{preview.ar}</Text>
            <View style={{ height: 1, backgroundColor: colors.border, marginVertical: 8 }} />
            <Text style={[styles.previewText, { fontStyle: 'italic', opacity: 0.8 }]}>{preview.en}</Text>
          </View>
        )}

        <Text style={[styles.label, { marginTop: spacing.md }]}>{t('digest.archive')}</Text>
        {archive && archive.length > 0 ? (
          archive.map((n) => (
            <View key={n._id} style={styles.archiveItem}>
              <View style={{ flex: 1 }}>
                <Text style={styles.archiveBody} numberOfLines={2}>
                  {n.body}
                </Text>
                <Text style={styles.archiveMeta}>
                  {new Date(n.sentAt ?? n.createdAt).toLocaleString()}
                </Text>
              </View>
              <Text
                style={[
                  styles.statusPill,
                  n.status === 'sent' && { backgroundColor: '#DCFCE7', color: '#166534' },
                  n.status === 'queued' && { backgroundColor: '#FEF3C7', color: '#92400E' },
                  n.status === 'failed' && { backgroundColor: '#FEE2E2', color: '#991B1B' },
                ]}
              >
                {t(`digest.${n.status === 'sent' ? 'delivered' : n.status}`)}
              </Text>
            </View>
          ))
        ) : (
          <Text style={styles.empty}>{t('digest.archiveEmpty')}</Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xl * 2 },
  sub: { color: colors.inkMuted, fontSize: typography.sizes.sm },
  card: { backgroundColor: '#fff', borderRadius: radius.xl, padding: spacing.lg, gap: spacing.sm },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    marginBottom: spacing.sm,
  },
  toggleLabel: { fontSize: typography.sizes.md, fontWeight: typography.weights.semibold, color: colors.ink },
  label: {
    fontSize: typography.sizes.sm,
    color: colors.inkMuted,
    fontWeight: typography.weights.medium,
    marginTop: spacing.sm,
  },
  hint: { fontSize: typography.sizes.xs, color: colors.inkSubtle },
  input: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: colors.border,
    fontSize: typography.sizes.md,
  },
  inputError: { borderColor: colors.danger },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  pill: {
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pillActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  pillText: { color: colors.inkMuted, fontSize: typography.sizes.sm },
  pillTextActive: { color: '#fff', fontWeight: typography.weights.semibold },
  actionRow: { gap: spacing.sm },
  savedFlash: { fontSize: typography.sizes.sm, color: colors.success, textAlign: 'center' },
  previewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
  previewBtnText: { color: colors.primary, fontWeight: typography.weights.semibold, fontSize: typography.sizes.sm },
  previewCard: { backgroundColor: '#fff', borderRadius: radius.lg, padding: spacing.md, gap: 4 },
  previewText: { fontSize: typography.sizes.sm, color: colors.ink, lineHeight: 22 },
  archiveItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: '#fff',
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  archiveBody: { fontSize: typography.sizes.sm, color: colors.ink },
  archiveMeta: { fontSize: typography.sizes.xs, color: colors.inkSubtle, marginTop: 2 },
  statusPill: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.semibold,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  empty: { color: colors.inkSubtle, padding: spacing.md, textAlign: 'center' },
});
