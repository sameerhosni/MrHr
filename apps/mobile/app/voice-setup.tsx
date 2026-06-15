import { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Alert, Animated, Easing } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Audio } from 'expo-av';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { colors, radius, spacing, typography } from '../lib/theme';
import { Button } from '../components/Button';
import { ScreenHeader } from '../components/ScreenHeader';
import { api } from '../lib/api';
import { useMilestoneBus } from '../lib/milestoneBus';
import { ensureBiometricPrivacy } from '../lib/biometricGate';
import { useAhaBus } from '../lib/ahaBus';
import { useAuth } from '../lib/auth';
import { fileUriToBase64 } from '../lib/biometricCapture';

const MAX_DURATION_MS = 8_000;

/**
 * BRD §FR-C.04 — voice enrollment.
 * Records a short clip with expo-av, base64-encodes it, and uploads to
 * /api/biometrics/enroll. Authentica /verify-by-voice handles matching at
 * verification time; the BRD's single-sentence prompt is stored in i18n.
 */
export default function VoiceSetup() {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState<'idle' | 'recording' | 'uploading'>('idle');
  const recordingRef = useRef<Audio.Recording | null>(null);
  const stopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pulse = useRef(new Animated.Value(1)).current;

  const enqueue = useMilestoneBus((s) => s.enqueue);
  const pushAha = useAhaBus((s) => s.push);
  const refreshUser = useAuth((s) => s.refreshUser);

  useEffect(() => {
    ensureBiometricPrivacy('/voice-setup');
    return () => {
      if (stopTimerRef.current) clearTimeout(stopTimerRef.current);
      recordingRef.current?.stopAndUnloadAsync().catch(() => null);
    };
  }, []);

  useEffect(() => {
    if (phase !== 'recording') {
      pulse.setValue(1);
      return;
    }
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1.18, duration: 600, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 600, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    ).start();
  }, [phase, pulse]);

  async function startRecording() {
    try {
      const perm = await Audio.requestPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(t('common.error'), t('biometric.microphonePermissionRequired'));
        return;
      }
      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
      const { recording } = await Audio.Recording.createAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
      recordingRef.current = recording;
      setPhase('recording');
      stopTimerRef.current = setTimeout(() => stopAndUpload(), MAX_DURATION_MS);
    } catch (e: any) {
      Alert.alert(t('common.error'), e?.message ?? '');
    }
  }

  async function stopAndUpload() {
    if (stopTimerRef.current) {
      clearTimeout(stopTimerRef.current);
      stopTimerRef.current = null;
    }
    const rec = recordingRef.current;
    if (!rec) return;
    setPhase('uploading');
    setBusy(true);
    try {
      await rec.stopAndUnloadAsync();
      const uri = rec.getURI();
      recordingRef.current = null;
      if (!uri) throw new Error(t('biometric.noAudioCaptured'));

      const sample = await fileUriToBase64(uri);
      const r = await api<{ milestone: any; biometricPro?: any; fullSecurity: any }>('/api/biometrics/enroll', {
        method: 'POST',
        body: JSON.stringify({ kind: 'voice', sample }),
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
      setPhase('idle');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surfaceAlt }}>
      <ScreenHeader title={t('biometric.voiceTitle')} />
      <View style={styles.container}>
        <Text style={styles.title}>{t('biometric.voiceTitle')}</Text>
        <Text style={styles.sub}>{t('biometric.voiceSub')}</Text>
        <View style={styles.promptCard}>
          <Text style={styles.promptText}>{t('biometric.voicePhrase')}</Text>
        </View>
        <Animated.View style={[styles.mic, { transform: [{ scale: pulse }] }, phase === 'recording' && styles.micRecording]}>
          <Ionicons name={phase === 'recording' ? 'mic' : 'mic-outline'} size={72} color={phase === 'recording' ? '#fff' : colors.primary} />
        </Animated.View>
        <Button
          title={phase === 'recording' ? t('biometric.stopSave') : t('biometric.record')}
          onPress={() => (phase === 'recording' ? stopAndUpload() : startRecording())}
          loading={busy}
          disabled={phase === 'uploading'}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: spacing.lg, gap: spacing.md, alignItems: 'center' },
  title: { fontSize: typography.sizes.xxl, fontWeight: typography.weights.bold, color: colors.ink },
  sub: { color: colors.inkMuted, textAlign: 'center' },
  promptCard: {
    backgroundColor: '#fff',
    borderRadius: radius.xl,
    padding: spacing.lg,
    width: '100%',
    borderWidth: 1,
    borderColor: colors.border,
  },
  promptText: { fontSize: typography.sizes.lg, color: colors.ink, textAlign: 'center', fontStyle: 'italic' },
  mic: {
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: spacing.xl,
  },
  micRecording: { backgroundColor: colors.danger },
});
