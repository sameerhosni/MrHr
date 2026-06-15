import { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { colors, radius, spacing, typography } from '../lib/theme';
import { Button } from '../components/Button';
import { api } from '../lib/api';

const PRIVACY_VERSION = '1.0';

/**
 * BRD §FR-C.01 — Biometric Privacy Notice (PDPL).
 * Mandatory consent before any biometric capture. Audit-logged on accept;
 * `nextRoute` query param tells us where to send the user once they consent.
 */
export default function BiometricPrivacy() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ next?: string }>();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function accept() {
    setBusy(true);
    setErr(null);
    try {
      await api('/api/biometrics/privacy/accept', {
        method: 'POST',
        body: JSON.stringify({ version: PRIVACY_VERSION }),
      });
      const next = params.next ?? '/biometric-setup';
      router.replace(next as any);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <Pressable onPress={() => router.replace('/(tabs)')} hitSlop={10} style={{ alignSelf: 'flex-start' }}>
          <Ionicons name="chevron-back" size={24} color={colors.ink} />
        </Pressable>

        <View style={styles.shieldWrap}>
          <Ionicons name="shield-checkmark" size={56} color={colors.primary} />
        </View>

        <Text style={styles.title}>{t('biometric.privacyTitle')}</Text>
        <Text style={styles.intro}>{t('biometric.privacyIntro')}</Text>

        <View style={styles.list}>
          <Bullet text={t('biometric.privacyPoint1')} />
          <Bullet text={t('biometric.privacyPoint2')} />
          <Bullet text={t('biometric.privacyPoint3')} />
        </View>

        <View style={styles.residency}>
          <Ionicons name="location-outline" size={18} color={colors.primaryDark} />
          <Text style={styles.residencyText}>{t('biometric.privacyResidency')}</Text>
        </View>

        {err && <Text style={styles.err}>{err}</Text>}

        <Button title={t('biometric.privacyAccept')} onPress={accept} loading={busy} />
        <Pressable onPress={() => router.replace('/(tabs)')} style={{ alignItems: 'center', paddingVertical: 8 }}>
          <Text style={{ color: colors.inkSubtle }}>{t('biometric.privacyDecline')}</Text>
        </Pressable>

        <Text style={styles.version}>{t('biometric.privacyVersion', { v: PRIVACY_VERSION })}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function Bullet({ text }: { text: string }) {
  return (
    <View style={styles.bullet}>
      <Ionicons name="checkmark-circle" size={20} color={colors.success} />
      <Text style={styles.bulletText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surfaceAlt },
  container: { padding: spacing.xl, gap: spacing.md },
  shieldWrap: {
    alignSelf: 'center',
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: spacing.lg,
  },
  title: { fontSize: typography.sizes.xxl, fontWeight: typography.weights.bold, color: colors.ink, textAlign: 'center' },
  intro: { fontSize: typography.sizes.md, color: colors.inkMuted, textAlign: 'center', marginBottom: spacing.md },
  list: { gap: spacing.md, paddingVertical: spacing.md },
  bullet: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  bulletText: { flex: 1, fontSize: typography.sizes.sm, color: colors.ink, lineHeight: 20 },
  residency: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.primaryLight,
    padding: spacing.md,
    borderRadius: radius.lg,
  },
  residencyText: { flex: 1, fontSize: typography.sizes.xs, color: colors.primaryDark, lineHeight: 18 },
  err: { color: colors.danger, fontSize: typography.sizes.sm, textAlign: 'center' },
  version: { textAlign: 'center', fontSize: typography.sizes.xs, color: colors.inkSubtle, marginTop: spacing.md },
});
