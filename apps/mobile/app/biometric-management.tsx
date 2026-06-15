import { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { colors, radius, spacing, typography } from '../lib/theme';
import { ScreenHeader } from '../components/ScreenHeader';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';

type Method = { kind: 'fingerprint' | 'face' | 'voice'; enrolled: boolean };
type Resp = { methods: Method[]; activeCount: number };

const META: Record<Method['kind'], { icon: any; setupRoute: string; labelKey: string }> = {
  fingerprint: { icon: 'finger-print', setupRoute: '/biometric-setup', labelKey: 'biometric.fingerTitle' },
  face: { icon: 'happy-outline', setupRoute: '/face-setup', labelKey: 'biometric.faceTitle' },
  voice: { icon: 'mic-outline', setupRoute: '/voice-setup', labelKey: 'biometric.voiceTitle' },
};

export default function BiometricManagement() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const refreshUser = useAuth((s) => s.refreshUser);

  const { data, isLoading } = useQuery({
    queryKey: ['biometrics'],
    queryFn: () => api<Resp>('/api/biometrics'),
  });

  const remove = useMutation({
    mutationFn: (kind: Method['kind']) => api(`/api/biometrics/${kind}`, { method: 'DELETE' }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['biometrics'] });
      await refreshUser();
    },
    onError: (e: any) => Alert.alert(t('common.error'), e?.message ?? ''),
  });

  function confirmRemove(kind: Method['kind']) {
    if ((data?.activeCount ?? 0) <= 1) {
      Alert.alert(t('common.error'), t('biometric.cannotRemoveLast'));
      return;
    }
    Alert.alert(
      t('biometric.confirmRemoveTitle', { method: t(META[kind].labelKey) }),
      t('biometric.confirmRemoveBody'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('biometric.remove'), style: 'destructive', onPress: () => remove.mutate(kind) },
      ],
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surfaceAlt }}>
      <ScreenHeader title={t('biometric.manageTitle')} />
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.sub}>{t('biometric.manageSub')}</Text>

        <View style={styles.list}>
          {(data?.methods ?? []).map((m) => (
            <Row
              key={m.kind}
              kind={m.kind}
              enrolled={m.enrolled}
              onSetup={() => router.push(META[m.kind].setupRoute as any)}
              onRemove={() => confirmRemove(m.kind)}
              busy={remove.isPending}
            />
          ))}
          {isLoading && <Text style={styles.loading}>{t('common.loading')}</Text>}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Row({
  kind,
  enrolled,
  onSetup,
  onRemove,
  busy,
}: {
  kind: Method['kind'];
  enrolled: boolean;
  onSetup: () => void;
  onRemove: () => void;
  busy: boolean;
}) {
  const { t } = useTranslation();
  return (
    <View style={styles.row}>
      <View style={styles.iconWrap}>
        <Ionicons name={META[kind].icon} size={22} color={colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.method}>{t(META[kind].labelKey)}</Text>
        <Text style={[styles.status, enrolled ? { color: colors.success } : { color: colors.inkSubtle }]}>
          {enrolled ? t('biometric.methodActive') : t('biometric.methodNotSet')}
        </Text>
      </View>
      {enrolled ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Pressable onPress={onSetup} disabled={busy}>
            <Text style={styles.linkSecondary}>{t('biometric.reEnroll')}</Text>
          </Pressable>
          <Pressable onPress={onRemove} disabled={busy}>
            <Text style={styles.linkDanger}>{t('biometric.remove')}</Text>
          </Pressable>
        </View>
      ) : (
        <Pressable onPress={onSetup}>
          <Text style={styles.linkPrimary}>{t('biometric.setUp')}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.md },
  sub: { color: colors.inkMuted, fontSize: typography.sizes.sm },
  list: { backgroundColor: '#fff', borderRadius: radius.xl, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  method: { fontSize: typography.sizes.md, fontWeight: typography.weights.semibold, color: colors.ink },
  status: { fontSize: typography.sizes.xs, marginTop: 2 },
  linkPrimary: { color: colors.primary, fontWeight: typography.weights.semibold, fontSize: typography.sizes.sm },
  linkSecondary: { color: colors.inkMuted, fontSize: typography.sizes.sm },
  linkDanger: { color: colors.danger, fontWeight: typography.weights.semibold, fontSize: typography.sizes.sm },
  loading: { color: colors.inkSubtle, padding: spacing.lg },
});
