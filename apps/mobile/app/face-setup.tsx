import { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Alert, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { colors, spacing, typography } from '../lib/theme';
import { Button } from '../components/Button';
import { ScreenHeader } from '../components/ScreenHeader';
import { api } from '../lib/api';
import { useMilestoneBus } from '../lib/milestoneBus';
import { ensureBiometricPrivacy } from '../lib/biometricGate';
import { useAhaBus } from '../lib/ahaBus';
import { useAuth } from '../lib/auth';

/**
 * BRD §FR-C.03 — face enrollment.
 * Captures a single still from the front camera, base64-encodes it, and
 * uploads to /api/biometrics/enroll. Backend AES-256-GCM encrypts the sample
 * before persisting it (BRD §19.3).
 *
 * Liveness check happens server-side via Authentica /verify-by-face on every
 * subsequent verification.
 */
export default function FaceSetup() {
  const { t } = useTranslation();
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);
  const [busy, setBusy] = useState<'capturing' | 'uploading' | null>(null);
  const enqueue = useMilestoneBus((s) => s.enqueue);
  const pushAha = useAhaBus((s) => s.push);
  const refreshUser = useAuth((s) => s.refreshUser);

  useEffect(() => {
    ensureBiometricPrivacy('/face-setup');
  }, []);

  async function captureAndEnrol() {
    if (!cameraRef.current) return;
    setBusy('capturing');
    try {
      const photo = await cameraRef.current.takePictureAsync({
        base64: true,
        quality: 0.5,
        skipProcessing: false,
      });
      if (!photo?.base64) throw new Error(t('biometric.captureFailed'));
      setBusy('uploading');
      const r = await api<{ milestone: any; biometricPro?: any; fullSecurity: any }>('/api/biometrics/enroll', {
        method: 'POST',
        body: JSON.stringify({ kind: 'face', sample: photo.base64 }),
      });
      enqueue(r.milestone);
      enqueue(r.biometricPro);
      if (r.fullSecurity && !r.fullSecurity.alreadyCompleted) {
        pushAha({
          key: 'full_security_unlocked',
          headlineKey: 'aha.fullSecurityHeadline',
          bodyKey: 'aha.fullSecurityBody',
          points: r.fullSecurity.points ?? 30,
        });
      }
      await refreshUser();
      router.back();
    } catch (e: any) {
      Alert.alert(t('common.error'), e?.message ?? '');
    } finally {
      setBusy(null);
    }
  }

  if (!permission) {
    return (
      <SafeAreaView style={styles.dark}>
        <ScreenHeader title={t('biometric.faceTitle')} />
      </SafeAreaView>
    );
  }

  if (!permission.granted) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.surfaceAlt }}>
        <ScreenHeader title={t('biometric.faceTitle')} />
        <View style={styles.permWrap}>
          <Ionicons name="camera-outline" size={64} color={colors.primary} />
          <Text style={styles.permTitle}>{t('biometric.faceTitle')}</Text>
          <Text style={styles.permSub}>{t('biometric.faceSub')}</Text>
          <Button title={t('common.continue')} onPress={requestPermission} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.dark}>
      <ScreenHeader title={t('biometric.faceTitle')} />
      <View style={styles.cameraWrap}>
        <CameraView ref={cameraRef} style={StyleSheet.absoluteFill} facing="front" mute />
        <View style={styles.overlay} pointerEvents="none">
          <View style={styles.frame} />
        </View>
      </View>
      <View style={styles.controls}>
        <Text style={styles.help}>{t('biometric.faceSub')}</Text>
        <Pressable onPress={captureAndEnrol} disabled={!!busy} style={styles.shutter}>
          <View style={[styles.shutterInner, busy && { opacity: 0.5 }]} />
        </Pressable>
        <Text style={styles.status}>
          {busy === 'capturing'
            ? t('biometric.capture') + '…'
            : busy === 'uploading'
              ? t('common.loading')
              : ' '}
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  dark: { flex: 1, backgroundColor: '#000' },
  permWrap: {
    flex: 1,
    padding: spacing.xl,
    gap: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  permTitle: { fontSize: typography.sizes.xxl, fontWeight: typography.weights.bold, color: colors.ink, textAlign: 'center' },
  permSub: { fontSize: typography.sizes.md, color: colors.inkMuted, textAlign: 'center', marginBottom: spacing.lg },
  cameraWrap: { flex: 1, position: 'relative' },
  overlay: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  frame: {
    width: 240,
    height: 320,
    borderRadius: 160,
    borderWidth: 4,
    borderColor: 'rgba(255,255,255,0.85)',
  },
  controls: { padding: spacing.xl, gap: spacing.md, alignItems: 'center', backgroundColor: '#000' },
  help: { color: '#fff', fontSize: typography.sizes.sm, textAlign: 'center' },
  shutter: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 4,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#fff',
  },
  status: { color: '#fff', fontSize: typography.sizes.xs, height: 16 },
});
