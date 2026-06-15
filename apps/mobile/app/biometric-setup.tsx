import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import * as LocalAuth from 'expo-local-authentication';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useColors } from '../hooks/useColors';
import { api } from '../lib/api';
import { useAhaBus } from '../lib/ahaBus';
import { ensureBiometricPrivacy } from '../lib/biometricGate';
import { useMilestoneBus } from '../lib/milestoneBus';
import { useApp } from '../context/AppContext';

export default function BiometricSetup() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ from?: string; companyFrom?: string }>();
  const enqueue = useMilestoneBus((s) => s.enqueue);
  const pushAha = useAhaBus((s) => s.push);
  const { addBiometric, setHasViewedJourneyOverview } = useApp();

  const [progress, setProgress] = useState(0);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const hintSlide = useRef(new Animated.Value(18)).current;
  const hintOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.12, duration: 800, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
      ]),
    );
    pulse.start();

    const hintTimer = setTimeout(() => {
      Animated.parallel([
        Animated.timing(hintSlide, { toValue: 0, duration: 420, useNativeDriver: true }),
        Animated.timing(hintOpacity, { toValue: 1, duration: 420, useNativeDriver: true }),
      ]).start();
    }, 600);

    return () => {
      clearTimeout(hintTimer);
      pulse.stop();
    };
  }, [hintOpacity, hintSlide, pulseAnim]);

  async function enroll() {
    if (busy || done) return;
    setBusy(true);
    setErr(null);
    setProgress(0);

    let tick: ReturnType<typeof setInterval> | null = null;
    try {
      const hasHw = await LocalAuth.hasHardwareAsync();
      const enrolled = await LocalAuth.isEnrolledAsync();
      if (!hasHw) {
        throw new Error(t('biometric.noHardware'));
      }
      if (!enrolled) {
        throw new Error(t('checkInFlow.biometricUnavailable'));
      }

      tick = setInterval(() => {
        setProgress((p) => (p < 0.9 ? Math.min(0.9, p + 0.04) : p));
      }, 80);

      const res = await LocalAuth.authenticateAsync({
        promptMessage: t('biometricSetup.keepStill'),
        cancelLabel: t('common.cancel'),
        disableDeviceFallback: true,
      });
      if (!res.success) throw new Error(t('biometricSetup.cancelled'));

      if (tick) clearInterval(tick);
      setProgress(1);

      await ensureBiometricPrivacy('/biometric-setup');
      const r = await api<{ milestone: any; biometricPro?: any; fullSecurity: any }>('/api/biometrics/enroll', {
        method: 'POST',
        body: JSON.stringify({ kind: 'fingerprint' }),
      });
      enqueue(r.milestone);
      await addBiometric('fingerprint');
      enqueue(r.biometricPro);
      if (r.fullSecurity && !r.fullSecurity.alreadyCompleted) {
        pushAha({
          key: 'full_security_unlocked',
          headlineKey: 'aha.fullSecurityHeadline',
          bodyKey: 'aha.fullSecurityBody',
          points: r.fullSecurity.points ?? 30,
        });
      }

      if (Platform.OS !== 'web') {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => null);
      }
      setDone(true);
      setTimeout(() => router.replace('/journey-overview'), 600);
    } catch (e: any) {
      if (tick) clearInterval(tick);
      setErr(e?.message ?? t('biometricSetup.registerError'));
      setProgress(0);
    } finally {
      setBusy(false);
    }
  }

  const skipSetup = async () => {
    await setHasViewedJourneyOverview(true);
    router.replace('/(tabs)');
  };

  const handleBack = () => {
    if (params.from === 'company-setup') {
      router.replace({
        pathname: '/company-setup',
        params: params.companyFrom ? { from: params.companyFrom } : {},
      });
      return;
    }
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace('/(tabs)');
  };

  const s = styles(colors, insets);

  return (
    <View style={s.root}>
      <View style={s.topBar}>
        <TouchableOpacity style={s.backBtn} onPress={handleBack}>
          <Feather name="arrow-left" size={20} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={s.stepLabel}>{t('biometricSetup.stepLabel')}</Text>
        <View style={{ width: 38 }} />
      </View>

      <View style={s.progressBar}>
        <View style={[s.progressFill, { width: done ? '100%' : '66%' }]} />
      </View>

      <View style={s.content}>
        <Animated.View
          style={[
            s.fingerRingOuter,
            { transform: [{ scale: done ? 1 : pulseAnim }] },
            done && { backgroundColor: colors.success + '20' },
          ]}
        >
          <View style={[s.fingerRingInner, done && { backgroundColor: colors.success + '30' }]}>
            <MaterialCommunityIcons
              name="fingerprint"
              size={72}
              color={done ? colors.success : colors.primary}
            />
          </View>
        </Animated.View>

        <Text style={s.title}>{done ? t('biometricSetup.registered') : t('biometricSetup.keepStill')}</Text>
        <Text style={s.subtitle}>
          {done
            ? t('biometricSetup.savedSub')
            : t('biometricSetup.holdSub')}
        </Text>

        <View style={s.progressWrap}>
          <View style={s.progressTrack}>
            <View
              style={[
                s.scanFill,
                { width: `${progress * 100}%` as any },
                done && { backgroundColor: colors.success },
              ]}
            />
          </View>
          <Text style={[s.progressLabel, done && { color: colors.success }]}>
            {done ? t('biometricSetup.complete') : `${Math.round(progress * 100)}%`}
          </Text>
        </View>

        {err && <Text style={s.err}>{err}</Text>}

        {!done && (
          <TouchableOpacity style={[s.enrollBtn, busy && { opacity: 0.7 }]} onPress={enroll} disabled={busy}>
            <MaterialCommunityIcons name="fingerprint" size={20} color="#fff" />
            <Text style={s.enrollBtnText}>{busy ? t('biometricSetup.scanning') : t('biometricSetup.register')}</Text>
          </TouchableOpacity>
        )}

        {!done && (
          <Animated.View
            style={[
              s.hintCard,
              {
                opacity: hintOpacity,
                transform: [{ translateY: hintSlide }],
              },
            ]}
          >
            <View style={s.hintHeader}>
              <MaterialCommunityIcons name="lightbulb-outline" size={15} color={colors.primary} />
              <Text style={s.hintTitle}>{t('biometricSetup.moreSecure')}</Text>
            </View>
            <View style={s.hintChipRow}>
              <View style={s.hintChip}>
                <MaterialCommunityIcons name="face-recognition" size={16} color={colors.primary} />
                <Text style={s.hintChipText}>{t('biometricSetup.faceRecognition')}</Text>
              </View>
              <View style={s.hintChip}>
                <MaterialCommunityIcons name="microphone" size={16} color={colors.primary} />
                <Text style={s.hintChipText}>{t('biometricSetup.voiceRecognition')}</Text>
              </View>
            </View>
            <Text style={s.hintFooter}>{t('biometricSetup.securitySettings')}</Text>
          </Animated.View>
        )}

        {!done && (
          <TouchableOpacity style={s.skipBtn} onPress={skipSetup}>
            <Text style={s.skipBtnText}>{t('biometricSetup.later')}</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = (colors: ReturnType<typeof useColors>, insets: ReturnType<typeof useSafeAreaInsets>) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: colors.background,
      paddingTop: Platform.OS === 'web' ? Math.max(insets.top + 16, 64) : insets.top + 16,
      paddingBottom: Math.max(insets.bottom + 16, 32),
    },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      marginBottom: 12,
    },
    backBtn: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: colors.muted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stepLabel: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.foreground,
    },
    progressBar: {
      height: 3,
      backgroundColor: colors.muted,
      marginHorizontal: 24,
      borderRadius: 2,
      marginBottom: 8,
      overflow: 'hidden',
    },
    progressFill: {
      height: 3,
      backgroundColor: colors.primary,
      borderRadius: 2,
    },
    content: {
      flex: 1,
      alignItems: 'center',
      paddingHorizontal: 28,
      paddingTop: 48,
      gap: 24,
    },
    fingerRingOuter: {
      width: 160,
      height: 160,
      borderRadius: 80,
      backgroundColor: colors.primary + '15',
      alignItems: 'center',
      justifyContent: 'center',
    },
    fingerRingInner: {
      width: 120,
      height: 120,
      borderRadius: 60,
      backgroundColor: colors.primary + '25',
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: {
      fontSize: 26,
      fontWeight: '800',
      color: colors.foreground,
      textAlign: 'center',
    },
    subtitle: {
      fontSize: 15,
      color: colors.mutedForeground,
      textAlign: 'center',
      lineHeight: 24,
    },
    progressWrap: {
      width: '100%',
      gap: 8,
    },
    progressTrack: {
      height: 8,
      backgroundColor: colors.muted,
      borderRadius: 4,
      overflow: 'hidden',
    },
    scanFill: {
      height: 8,
      backgroundColor: colors.primary,
      borderRadius: 4,
    },
    progressLabel: {
      fontSize: 13,
      color: colors.mutedForeground,
      textAlign: 'right',
      fontWeight: '600',
    },
    err: {
      color: colors.destructive,
      fontSize: 13,
      fontWeight: '600',
      textAlign: 'center',
    },
    enrollBtn: {
      width: '100%',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: colors.primary,
      borderRadius: 14,
      paddingVertical: 15,
    },
    enrollBtnText: {
      color: '#fff',
      fontSize: 15,
      fontWeight: '800',
    },
    hintCard: {
      width: '100%',
      backgroundColor: colors.primary + '0e',
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.primary + '22',
      padding: 16,
      gap: 10,
    },
    hintHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    hintTitle: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.primary,
    },
    hintChipRow: {
      flexDirection: 'row',
      gap: 8,
    },
    hintChip: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: colors.card,
      borderRadius: 10,
      paddingVertical: 8,
      paddingHorizontal: 10,
      borderWidth: 1,
      borderColor: colors.border,
    },
    hintChipText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.foreground,
      flexShrink: 1,
    },
    hintFooter: {
      fontSize: 11,
      color: colors.mutedForeground,
      textAlign: 'center',
    },
    skipBtn: {
      paddingVertical: 8,
    },
    skipBtnText: {
      fontSize: 14,
      color: colors.mutedForeground,
      fontWeight: '500',
    },
  });
