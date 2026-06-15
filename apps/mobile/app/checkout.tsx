import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import * as LocalAuth from 'expo-local-authentication';
import * as Location from 'expo-location';
import { useLocalSearchParams, router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useMilestoneBus } from '../lib/milestoneBus';
import { enqueueCheckOut } from '../lib/offlineQueue';
import { useSessionSummary } from '../lib/sessionSummary';
import { streakDaysForKey, useStreakBus } from '../lib/streakBus';
import { useColors } from '../hooks/useColors';
import { useApp } from '../context/AppContext';

type ActiveAttendance = {
  _id: string;
  checkInAt: string;
  shiftId?: string;
  pointsEarned?: number;
};
type Shift = { _id: string; name: string; type?: string; startTime: string; endTime: string };
type Step = 'confirm' | 'early_warning' | 'biometric' | 'done';
type CheckOutResponse = {
  attendance: any;
  milestone: any;
  shiftMilestone?: any;
  teamPlayerMilestone?: any;
  earlyCheckout?: boolean;
  pointsEarned?: number;
  gamification?: { balancePoints?: number; totalPoints?: number; badge?: string; streakDays?: number };
};

export default function CheckoutScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const qc = useQueryClient();
  const enqueue = useMilestoneBus((s) => s.enqueue);
  const refreshUser = useAuth((s) => s.refreshUser);
  const setSession = useSessionSummary((s) => s.set);
  const pushStreak = useStreakBus((s) => s.push);
  const { recordCompletedSession } = useApp();
  const [step, setStep] = useState<Step>('confirm');
  const [bioErr, setBioErr] = useState<string | null>(null);
  const [biometricProgress, setBiometricProgress] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const warnAnim = useRef(new Animated.Value(0)).current;

  const { data: activeData, isLoading } = useQuery({
    queryKey: ['active'],
    queryFn: () => api<{ attendance: ActiveAttendance | null }>('/api/attendance/active'),
  });
  const { data: shiftsData } = useQuery({
    queryKey: ['shifts'],
    queryFn: () => api<{ shifts: Shift[] }>('/api/shifts'),
  });

  const attendance = activeData?.attendance ?? null;
  const attendanceId = id ?? attendance?._id;
  const shift = useMemo(
    () => shiftsData?.shifts?.find((s) => s._id === attendance?.shiftId) ?? null,
    [attendance?.shiftId, shiftsData?.shifts],
  );
  const elapsed = attendance ? getElapsedMin(attendance.checkInAt, now) : 0;
  const isEarly = attendance ? elapsed < 30 : false;
  const estimatedPoints = Math.max(Math.round((elapsed / 60) * 20), 0);

  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(tick);
  }, []);

  useEffect(() => {
    if (step === 'early_warning') {
      warnAnim.setValue(0);
      Animated.spring(warnAnim, { toValue: 1, tension: 80, friction: 9, useNativeDriver: true }).start();
    }
  }, [step, warnAnim]);

  useEffect(() => {
    if (step !== 'biometric' || bioErr) return undefined;
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.1, duration: 800, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
      ]),
    );
    pulse.start();
    let p = 0;
    const iv = setInterval(() => {
      p = Math.min(p + 0.035, 0.92);
      setBiometricProgress(p);
    }, 70);
    return () => {
      clearInterval(iv);
      pulse.stop();
    };
  }, [step, bioErr, pulseAnim]);

  const mut = useMutation({
    mutationFn: async (targetAttendanceId: string) => {
      const hasHw = await LocalAuth.hasHardwareAsync();
      const enrolled = await LocalAuth.isEnrolledAsync();
      if (!hasHw || !enrolled) {
        throw new Error(t('checkInFlow.biometricUnavailable'));
      }
      const auth = await LocalAuth.authenticateAsync({
        promptMessage: t('shift.verifyCheckOut'),
        cancelLabel: t('common.cancel'),
      });
      if (!auth.success) throw new Error(t('shift.biometricFailed'));
      const pos = await getFastCurrentPosition().catch(() => null);
      const body = {
        attendanceId: targetAttendanceId,
        latitude: pos?.coords.latitude,
        longitude: pos?.coords.longitude,
      };
      try {
        return await api<CheckOutResponse>('/api/attendance/check-out', {
          method: 'POST',
          body: JSON.stringify(body),
        });
      } catch (e: any) {
        const msg = String(e?.message ?? '');
        if (/Network request failed|fetch|TypeError/i.test(msg)) {
          await enqueueCheckOut(body);
          throw new Error('OFFLINE_QUEUED');
        }
        throw e;
      }
    },
    onSuccess: async (res) => {
      setBiometricProgress(1);
      setStep('done');
      if (Platform.OS !== 'web') {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      enqueue(res.teamPlayerMilestone ?? res.milestone ?? res.shiftMilestone);
      await qc.invalidateQueries({ queryKey: ['active'] });
      await refreshUser();
      setBioErr(null);
      const me = useAuth.getState().user;
      const completedSession = {
        id: String(res.attendance?._id ?? `session_${Date.now()}`),
        checkInTime: res.attendance?.checkInAt ?? attendance?.checkInAt ?? new Date().toISOString(),
        checkOutTime: res.attendance?.checkOutAt ?? new Date().toISOString(),
        duration: res.attendance?.durationMinutes ?? elapsed,
        pointsEarned: res.pointsEarned ?? res.teamPlayerMilestone?.points ?? res.milestone?.points ?? res.shiftMilestone?.points ?? 0,
        flags: res.earlyCheckout ? [t('shift.earlyFlag')] : [],
        shiftName: shift?.name ?? t('shift.unassignedFirstCheckIn'),
      };
      setSession({
        shiftName: shift?.name ?? null,
        pointsEarned: completedSession.pointsEarned,
        durationMinutes: completedSession.duration,
        checkInAt: completedSession.checkInTime,
        checkOutAt: completedSession.checkOutTime,
        verification: 'fingerprint',
        totalPoints: res.gamification?.totalPoints ?? me?.totalPoints ?? null,
        milestoneLabel: res.teamPlayerMilestone?.label ?? res.milestone?.label ?? res.shiftMilestone?.label ?? null,
      });
      await recordCompletedSession(completedSession, {
        totalPoints: res.gamification?.totalPoints ?? me?.totalPoints,
        balancePoints: res.gamification?.balancePoints ?? me?.balancePoints,
        currentStreak: res.gamification?.streakDays ?? me?.streakDays,
        hasCheckedOutOnce: true,
      });
      const popupMilestone = res.teamPlayerMilestone ?? res.milestone;
      const streakDays = streakDaysForKey(popupMilestone?.key) ?? res.gamification?.streakDays ?? me?.streakDays ?? 0;
      if (streakDaysForKey(popupMilestone?.key) && me?.name) {
        pushStreak({ streak: streakDays, userName: me.name });
      }
      setTimeout(() => router.replace('/(tabs)'), 600);
    },
    onError: (e: any) => {
      setBioErr(e?.message === 'OFFLINE_QUEUED' ? t('shift.checkoutQueued') : e?.message ?? t('shift.biometricFailed'));
      setStep('biometric');
      setBiometricProgress(0);
    },
  });

  const startCheckout = () => {
    if (!attendanceId) {
      setBioErr(t('shift.noActiveShiftFound'));
      return;
    }
    setBioErr(null);
    setBiometricProgress(0);
    setStep('biometric');
    mut.mutate(attendanceId);
  };

  const handleConfirmCheckout = () => {
    if (!attendance) {
      setBioErr(isLoading ? t('shift.loadingActive') : t('shift.noActiveShiftFound'));
      return;
    }
    if (isEarly) {
      setStep('early_warning');
    } else {
      startCheckout();
    }
  };

  const s = styles(colors, insets);
  const shiftName = shift?.name ?? t('shift.unassignedFirstCheckIn');

  return (
    <View style={s.root}>
      {step === 'confirm' && (
        <>
          <View style={s.header}>
            <TouchableOpacity style={s.backBtn} onPress={() => router.back()}>
              <Feather name="arrow-left" size={20} color={colors.foreground} />
            </TouchableOpacity>
            <Text style={s.title}>{t('shift.checkOut')}</Text>
            <Text style={s.subtitle}>{t('shift.endYourShift')}</Text>
          </View>

          <View style={s.centerContent}>
            <View style={[s.shiftCard, { borderLeftColor: colors.destructive }]}>
              <Text style={[s.shiftLabel, { color: colors.destructive }]}>{t('shift.summaryTitle')}</Text>
              <Text style={s.shiftName}>{shiftName}</Text>
              <View style={s.shiftInfoRow}>
                <Feather name="clock" size={14} color={colors.mutedForeground} />
                <Text style={s.shiftInfoText}>{t('shift.startedAt', { time: attendance ? formatTime(attendance.checkInAt) : '--' })}</Text>
              </View>
              <View style={s.shiftInfoRow}>
                <Feather name="activity" size={14} color={colors.mutedForeground} />
                <Text style={s.shiftInfoText}>{t('shift.durationSoFar', { duration: formatDuration(elapsed) })}</Text>
              </View>
              <View style={s.shiftInfoRow}>
                <MaterialCommunityIcons name="star" size={14} color={colors.warning} />
                <Text style={s.shiftInfoText}>{t('shift.estimatedPointsEarned', { points: estimatedPoints })}</Text>
              </View>
            </View>

            {isEarly && (
              <View style={s.earlyHint}>
                <Feather name="alert-triangle" size={15} color={colors.warning} />
                <Text style={s.earlyHintText}>
                  {t('shift.earlyWarn')}
                </Text>
              </View>
            )}

            <View style={s.noteCard}>
              <Feather name="info" size={16} color={colors.primary} />
              <Text style={s.noteText}>{t('shift.checkoutBiometricNote')}</Text>
            </View>

            {bioErr && <Text style={s.errorText}>{bioErr}</Text>}
          </View>

          <View style={s.footer}>
            <TouchableOpacity
              style={[s.checkOutBtn, (!attendance || mut.isPending) && s.disabledBtn]}
              onPress={handleConfirmCheckout}
              disabled={!attendance || mut.isPending}
              activeOpacity={0.85}
            >
              <MaterialCommunityIcons name="logout" size={22} color="#fff" />
              <Text style={s.checkOutText}>{mut.isPending ? t('shift.checkingOut') : t('shift.confirmCheckOut')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.cancelBtn} onPress={() => router.back()}>
              <Text style={s.cancelText}>{t('shift.cancelStayInShift')}</Text>
            </TouchableOpacity>
          </View>
        </>
      )}

      {step === 'early_warning' && (
        <View style={s.centerScreen}>
          <Animated.View style={[s.warningCard, { opacity: warnAnim, transform: [{ scale: warnAnim }] }]}>
            <View style={[s.warnIconCircle, { backgroundColor: colors.warning + '20' }]}>
              <Feather name="alert-triangle" size={40} color={colors.warning} />
            </View>
            <Text style={s.warnTitle}>{t('shift.earlyCheckoutTitle')}</Text>
            <Text style={s.warnDesc}>
              {t('shift.earlyCheckoutBody', { duration: formatDuration(elapsed) })}
            </Text>

            <View style={s.warnActions}>
              <TouchableOpacity style={[s.warnBtn, { backgroundColor: colors.destructive }]} onPress={startCheckout} activeOpacity={0.85}>
                <Text style={s.warnBtnText}>{t('shift.checkOutAnyway')}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.warnBtn, { backgroundColor: colors.muted }]} onPress={() => setStep('confirm')} activeOpacity={0.85}>
                <Text style={[s.warnBtnText, { color: colors.foreground }]}>{t('shift.stayInShift')}</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        </View>
      )}

      {step === 'biometric' && (
        <View style={s.centerScreen}>
          <View style={s.biometricCard}>
            <Animated.View style={[s.fingerRing, { borderColor: colors.primary, transform: [{ scale: pulseAnim }] }]}>
              <MaterialCommunityIcons name="fingerprint" size={72} color={colors.primary} />
            </Animated.View>
            <Text style={s.bioTitle}>{t('checkInFlow.scanFingerprint')}</Text>
            <Text style={s.bioDesc}>{t('shift.placeFingerCheckout')}</Text>
            {bioErr && <Text style={s.errorText}>{bioErr}</Text>}
            <View style={s.progressTrack}>
              <View style={[s.progressFill, { width: `${biometricProgress * 100}%` as any }]} />
            </View>
            {bioErr && (
              <View style={s.warnActions}>
                <TouchableOpacity style={[s.warnBtn, { backgroundColor: colors.destructive }]} onPress={startCheckout} activeOpacity={0.85}>
                  <Text style={s.warnBtnText}>{t('common.retry')}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[s.warnBtn, { backgroundColor: colors.muted }]} onPress={() => setStep('confirm')} activeOpacity={0.85}>
                  <Text style={[s.warnBtnText, { color: colors.foreground }]}>{t('common.back')}</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      )}

      {step === 'done' && (
        <View style={s.centerScreen}>
          <View style={s.successCard}>
            <View style={[s.successCircle, { backgroundColor: colors.success }]}>
              <Feather name="check" size={44} color="#fff" />
            </View>
            <Text style={s.successTitle}>{t('shift.summary.heroTitle')}</Text>
            <Text style={s.successSub}>{t('shift.headingToSummary')}</Text>
          </View>
        </View>
      )}
    </View>
  );
}

function formatTime(isoString: string) {
  return new Date(isoString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function getElapsedMin(startIso: string, now: number) {
  return Math.max(Math.floor((now - new Date(startIso).getTime()) / 60000), 0);
}

function formatDuration(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

async function getFastCurrentPosition() {
  const lastKnown = await Location.getLastKnownPositionAsync({
    maxAge: 120_000,
    requiredAccuracy: 250,
  }).catch(() => null);
  if (lastKnown) return lastKnown;

  return Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.Balanced,
    mayShowUserSettingsDialog: true,
  });
}

const styles = (colors: ReturnType<typeof useColors>, insets: ReturnType<typeof useSafeAreaInsets>) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: colors.background,
    },
    header: {
      paddingHorizontal: 24,
      paddingTop: Platform.OS === 'web' ? Math.max(insets.top + 16, 64) : insets.top + 24,
      paddingBottom: 16,
      gap: 4,
    },
    backBtn: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: colors.muted,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 8,
    },
    title: {
      fontSize: 30,
      fontWeight: '900',
      color: colors.foreground,
    },
    subtitle: {
      fontSize: 15,
      color: colors.mutedForeground,
    },
    centerContent: {
      flex: 1,
      paddingHorizontal: 24,
      gap: 16,
      justifyContent: 'center',
    },
    shiftCard: {
      backgroundColor: colors.card,
      borderRadius: 20,
      padding: 20,
      gap: 10,
      borderLeftWidth: 4,
    },
    shiftLabel: {
      fontSize: 11,
      fontWeight: '700',
      textTransform: 'uppercase',
      letterSpacing: 0.8,
    },
    shiftName: {
      fontSize: 22,
      fontWeight: '800',
      color: colors.foreground,
    },
    shiftInfoRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    shiftInfoText: {
      flex: 1,
      fontSize: 14,
      color: colors.mutedForeground,
    },
    earlyHint: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 10,
      backgroundColor: colors.warning + '14',
      borderRadius: 14,
      padding: 14,
      borderWidth: 1,
      borderColor: colors.warning + '30',
    },
    earlyHintText: {
      flex: 1,
      fontSize: 13,
      color: colors.foreground,
      lineHeight: 19,
    },
    noteCard: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 10,
      backgroundColor: colors.primary + '10',
      borderRadius: 14,
      padding: 14,
    },
    noteText: {
      flex: 1,
      fontSize: 13,
      color: colors.primary,
      lineHeight: 19,
    },
    errorText: {
      color: colors.destructive,
      fontSize: 13,
      fontWeight: '600',
      textAlign: 'center',
    },
    footer: {
      padding: 24,
      paddingBottom: Math.max(insets.bottom + 16, 32),
      gap: 12,
    },
    checkOutBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
      backgroundColor: colors.destructive,
      borderRadius: 18,
      paddingVertical: 18,
    },
    disabledBtn: {
      opacity: 0.55,
    },
    checkOutText: {
      color: '#fff',
      fontSize: 17,
      fontWeight: '800',
    },
    cancelBtn: {
      alignItems: 'center',
      paddingVertical: 10,
    },
    cancelText: {
      fontSize: 14,
      color: colors.mutedForeground,
      fontWeight: '500',
    },
    centerScreen: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: 32,
    },
    warningCard: {
      backgroundColor: colors.card,
      borderRadius: 24,
      padding: 32,
      alignItems: 'center',
      gap: 16,
      width: '100%',
    },
    warnIconCircle: {
      width: 88,
      height: 88,
      borderRadius: 44,
      alignItems: 'center',
      justifyContent: 'center',
    },
    warnTitle: {
      fontSize: 24,
      fontWeight: '900',
      color: colors.foreground,
    },
    warnDesc: {
      fontSize: 14,
      color: colors.mutedForeground,
      textAlign: 'center',
      lineHeight: 21,
    },
    warnActions: {
      width: '100%',
      gap: 10,
      marginTop: 8,
    },
    warnBtn: {
      borderRadius: 16,
      paddingVertical: 16,
      alignItems: 'center',
    },
    warnBtnText: {
      fontSize: 16,
      fontWeight: '700',
      color: '#fff',
    },
    biometricCard: {
      backgroundColor: colors.card,
      borderRadius: 24,
      padding: 36,
      alignItems: 'center',
      gap: 16,
      width: '100%',
    },
    fingerRing: {
      width: 140,
      height: 140,
      borderRadius: 70,
      borderWidth: 4,
      alignItems: 'center',
      justifyContent: 'center',
    },
    bioTitle: {
      fontSize: 22,
      fontWeight: '800',
      color: colors.foreground,
    },
    bioDesc: {
      fontSize: 13,
      color: colors.mutedForeground,
      textAlign: 'center',
    },
    progressTrack: {
      width: '100%',
      height: 6,
      backgroundColor: colors.muted,
      borderRadius: 3,
      overflow: 'hidden',
    },
    progressFill: {
      height: 6,
      backgroundColor: colors.primary,
      borderRadius: 3,
    },
    successCard: {
      backgroundColor: colors.card,
      borderRadius: 24,
      padding: 40,
      alignItems: 'center',
      gap: 16,
      width: '100%',
    },
    successCircle: {
      width: 100,
      height: 100,
      borderRadius: 50,
      alignItems: 'center',
      justifyContent: 'center',
    },
    successTitle: {
      fontSize: 28,
      fontWeight: '900',
      color: colors.foreground,
    },
    successSub: {
      fontSize: 15,
      color: colors.mutedForeground,
    },
  });
