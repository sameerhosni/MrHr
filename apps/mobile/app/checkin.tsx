import { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Pressable, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import * as LocalAuth from 'expo-local-authentication';
import * as Location from 'expo-location';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { colors, radius, spacing, typography } from '../lib/theme';
import { Button } from '../components/Button';
import { ApiError, api } from '../lib/api';
import { useMilestoneBus } from '../lib/milestoneBus';
import { useAhaBus } from '../lib/ahaBus';
import { useAuth } from '../lib/auth';
import { enqueueCheckIn } from '../lib/offlineQueue';
import { useApp } from '../context/AppContext';

type FlowStep = 'ready';
type CheckInPhase = 'idle' | 'biometric' | 'success';
type LocationIssueKind = 'manager_mismatch' | 'employee_mismatch' | 'permission';
type ActiveAttendance = { _id: string; shiftId?: string | null; checkInAt: string };
type CheckInBody = {
  latitude?: number;
  longitude?: number;
  biometricVerified: boolean;
  approvedRequestId?: string;
};
type GpsMismatch = {
  body: CheckInBody;
  distanceMetres?: number;
  radiusMetres?: number;
};
type LocationIssue = GpsMismatch & {
  kind: LocationIssueKind;
};
type RequestItem = {
  _id: string;
  type: string;
  status: string;
  payload?: { shiftId?: string };
};

function gpsMismatchFromError(body: CheckInBody, error: ApiError): GpsMismatch {
  const details = error.details as { distanceMetres?: unknown; radiusMetres?: unknown } | undefined;
  return {
    body,
    distanceMetres: typeof error.body?.distanceMetres === 'number'
      ? error.body.distanceMetres
      : typeof details?.distanceMetres === 'number'
        ? details.distanceMetres
        : undefined,
    radiusMetres: typeof error.body?.radiusMetres === 'number'
      ? error.body.radiusMetres
      : typeof details?.radiusMetres === 'number'
        ? details.radiusMetres
        : undefined,
  };
}

export default function CheckIn() {
  const params = useLocalSearchParams<{ autostart?: string; firstCheckin?: string }>();
  const { data: activeData, isLoading: activeLoading } = useQuery({
    queryKey: ['active'],
    queryFn: () => api<{ attendance: ActiveAttendance | null }>('/api/attendance/active'),
  });
  const activeAttendance = activeData?.attendance ?? null;
  const [step] = useState<FlowStep>('ready');
  const [err, setErr] = useState<string | null>(null);
  const [gpsMismatch, setGpsMismatch] = useState<GpsMismatch | null>(null);
  const [locationIssue, setLocationIssue] = useState<LocationIssue | null>(null);
  const [detectingLocation, setDetectingLocation] = useState(false);
  const [addingApprovedLocation, setAddingApprovedLocation] = useState(false);
  const [checkInPhase, setCheckInPhase] = useState<CheckInPhase>('idle');
  const [preCheckInInfoVisible, setPreCheckInInfoVisible] = useState(false);
  const autoStartHandledRef = useRef(false);
  const qc = useQueryClient();
  const enqueue = useMilestoneBus((s) => s.enqueue);
  const pushAha = useAhaBus((s) => s.push);
  const refreshUser = useAuth((s) => s.refreshUser);
  const authUser = useAuth((s) => s.user);
  const { refreshCompany } = useApp();
  const { t } = useTranslation();
  const isManagerRole = authUser?.role === 'admin' || authUser?.role === 'manager';

  const [queued, setQueued] = useState(false);

  const mut = useMutation({
    mutationFn: async (body: CheckInBody) => {
      const submitCheckIn = (requestBody: CheckInBody) => api<{ attendance: any; milestone: any }>('/api/attendance/check-in', {
        method: 'POST',
        body: JSON.stringify(requestBody),
      });
      try {
        return await submitCheckIn(body);
      } catch (e: any) {
        // BRD §FR-D.08 — queue for later when offline.
        const msg = String(e?.message ?? '');
        if (/Network request failed|fetch|TypeError/i.test(msg)) {
          await enqueueCheckIn(body);
          setQueued(true);
          throw new Error('OFFLINE_QUEUED');
        }
        if (e instanceof ApiError && e.code === 'GPS_MISMATCH') {
          const mismatch = gpsMismatchFromError(body, e);
          setGpsMismatch({
            ...mismatch,
          });
          setLocationIssue({
            kind: isManagerRole ? 'manager_mismatch' : 'employee_mismatch',
            ...mismatch,
          });
          throw new Error('GPS_MISMATCH');
        }
        throw e;
      }
    },
    onSuccess: async (res) => {
      enqueue(res.milestone);
      if (res.milestone?.key === 'first_check_in' && !res.milestone.alreadyCompleted) {
        pushAha({
          key: 'first_check_in',
          headlineKey: 'aha.firstCheckInHeadline',
          bodyKey: 'aha.firstCheckInBody',
          points: res.milestone.points ?? 100,
        });
      }
      // BRD §FR-E.03 — celebrate streak milestones at 3/5/10/20/30 days.
      const sa = (res as any).streakAward;
      if (sa && !sa.alreadyCompleted) {
        const days = parseInt(sa.key?.match(/(\d+)/)?.[1] ?? '0', 10);
        const isChamp = sa.key === 'thirty_day_streak';
        pushAha({
          key: sa.key,
          headlineKey: isChamp ? 'aha.streakChampHeadline' : 'aha.streakHeadline',
          bodyKey: isChamp ? 'aha.streakChampBody' : 'aha.streakBody',
          points: sa.points ?? 0,
          headlineVars: { days },
          bodyVars: { days },
        });
      }
      await qc.invalidateQueries({ queryKey: ['active'] });
      await refreshUser();
      setCheckInPhase('success');
      router.replace('/active-shift');
    },
    onError: (e: any) => {
      setCheckInPhase('idle');
      if (e?.message === 'GPS_MISMATCH') {
        setErr(null);
        return;
      }
      if (e?.message !== 'OFFLINE_QUEUED') setErr(e.message);
    },
  });

  const beginCheckIn = async () => {
    setPreCheckInInfoVisible(false);
    setErr(null);
    setGpsMismatch(null);
    setLocationIssue(null);
    setQueued(false);
    setDetectingLocation(true);

    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        const body = { biometricVerified: false };
        setLocationIssue({ kind: 'permission', body });
        return;
      }

      const pos = await getFastCurrentPosition();
      const body = {
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
        biometricVerified: true,
      };

      try {
        await api('/api/attendance/check-in/preflight', {
          method: 'POST',
          body: JSON.stringify({
            latitude: body.latitude,
            longitude: body.longitude,
          }),
        });
      } catch (e: any) {
        if (e instanceof ApiError && e.code === 'GPS_MISMATCH') {
          const mismatch = gpsMismatchFromError(body, e);
          setLocationIssue({
            kind: isManagerRole ? 'manager_mismatch' : 'employee_mismatch',
            ...mismatch,
          });
          return;
        }
        throw e;
      }

      setDetectingLocation(false);
      await runBiometricCheckIn(body);
    } catch (e: any) {
      setErr(e?.message ?? t('checkInFlow.locationDetectFailed'));
    } finally {
      setDetectingLocation(false);
    }
  };

  useEffect(() => {
    if (params.autostart !== '1' || autoStartHandledRef.current || activeLoading || activeAttendance) return;
    autoStartHandledRef.current = true;
    router.setParams({ autostart: undefined });
    void beginCheckIn();
  }, [activeAttendance, activeLoading, params.autostart]);

  useEffect(() => {
    if (params.autostart === '1' || autoStartHandledRef.current || activeLoading || activeAttendance || locationIssue || queued || err) return;
    setPreCheckInInfoVisible(true);
  }, [activeAttendance, activeLoading, err, locationIssue, params.autostart, queued]);

  const addDetectedLocationAsApproved = async () => {
    if (locationIssue?.body.latitude == null || locationIssue.body.longitude == null) return;
    setAddingApprovedLocation(true);
    setErr(null);
    try {
      await api('/api/company/approved-locations', {
        method: 'POST',
        body: JSON.stringify({
          label: t('checkInFlow.additionalLocationLabel'),
          latitude: locationIssue.body.latitude,
          longitude: locationIssue.body.longitude,
          radiusMeters: locationIssue.radiusMetres ?? 150,
        }),
      });
      await refreshCompany();
      await qc.invalidateQueries({ queryKey: ['company', 'me'] });
    } catch (e: any) {
      setErr(e?.message ?? t('checkInFlow.addLocationFailed'));
      return;
    } finally {
      setAddingApprovedLocation(false);
    }

    const body = {
      latitude: locationIssue.body.latitude,
      longitude: locationIssue.body.longitude,
      biometricVerified: true,
    };
    setLocationIssue(null);
    await runBiometricCheckIn(body);
  };

  const runBiometricCheckIn = async (body: CheckInBody) => {
    setErr(null);
    setGpsMismatch(null);
    setCheckInPhase('biometric');
    try {
      const hasHardware = await LocalAuth.hasHardwareAsync();
      const enrolled = await LocalAuth.isEnrolledAsync();
      if (!hasHardware || !enrolled) {
        throw new Error(t('checkInFlow.biometricUnavailable'));
      }
      const auth = await LocalAuth.authenticateAsync({
        promptMessage: t('shift.verifyCheckIn'),
        cancelLabel: t('common.cancel'),
        disableDeviceFallback: false,
      });
      if (!auth.success) {
        throw new Error(t('checkInFlow.biometricFailed'));
      }
      const approvedRequestId = await findApprovedGpsRequestId();
      mut.mutate({
        ...body,
        biometricVerified: true,
        ...(approvedRequestId ? { approvedRequestId } : {}),
      });
    } catch (e: any) {
      setCheckInPhase('idle');
      setErr(e?.message ?? t('checkInFlow.biometricFailed'));
    }
  };

  const isAutoStartFlow = params.autostart === '1' || autoStartHandledRef.current;
  const hasBlockingState = !!activeAttendance || !!locationIssue || queued || !!err;
  const showProgressState =
    detectingLocation ||
    checkInPhase !== 'idle' ||
    (isAutoStartFlow && !hasBlockingState);

  return (
    <SafeAreaView style={styles.safe}>
      {hasBlockingState ? (
        <View style={styles.stateRoot}>
          {activeAttendance ? (
            <View style={styles.phaseCard}>
              <View style={styles.activeNotice}>
                <Ionicons name="information-circle-outline" size={20} color={colors.primary} />
                <Text style={styles.activeNoticeText}>{t('shift.alreadyActiveCheckout')}</Text>
              </View>
              <Pressable
                style={[styles.beginBtn, styles.beginBtnDisabled]}
                onPress={() => router.replace({ pathname: '/checkout', params: { id: activeAttendance._id } })}
              >
                <Ionicons name="log-out-outline" size={24} color="#fff" />
                <Text style={styles.beginBtnText}>{t('shift.checkOut')}</Text>
              </Pressable>
            </View>
          ) : null}

          {locationIssue ? (
            <View style={styles.gpsCard}>
              <View style={styles.gpsHeader}>
                <Ionicons name="location-outline" size={22} color={colors.warning} />
                <Text style={styles.gpsTitle}>
                  {locationIssue.kind === 'permission'
                    ? t('checkInFlow.locationPermissionTitle')
                    : locationIssue.kind === 'manager_mismatch'
                      ? t('checkInFlow.managerLocationMismatchTitle')
                      : t('checkInFlow.employeeLocationMismatchTitle')}
                </Text>
              </View>
              <Text style={styles.gpsBody}>
                {locationIssue.kind === 'permission'
                  ? t('checkInFlow.locationPermissionBody')
                  : locationIssue.kind === 'manager_mismatch'
                    ? t('checkInFlow.managerLocationMismatchBody', {
                        distance: locationIssue.distanceMetres ?? '--',
                        radius: locationIssue.radiusMetres ?? '--',
                      })
                    : t('checkInFlow.employeeLocationMismatchBody', {
                        distance: locationIssue.distanceMetres ?? '--',
                        radius: locationIssue.radiusMetres ?? '--',
                      })}
              </Text>
              {locationIssue.kind === 'manager_mismatch' && (
                <Button
                  title={t('checkInFlow.addApprovedLocation')}
                  variant="secondary"
                  onPress={() => void addDetectedLocationAsApproved()}
                  loading={addingApprovedLocation}
                />
              )}
              {locationIssue.kind === 'employee_mismatch' && (
                <Button
                  title={t('checkInFlow.adjustedLocation')}
                  variant="secondary"
                  onPress={() => void beginCheckIn()}
                  loading={detectingLocation}
                />
              )}
            </View>
          ) : null}

          {queued ? (
            <View style={styles.queuedCard}>
              <Ionicons name="cloud-offline-outline" size={28} color={colors.warning} />
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={styles.queuedTitle}>{t('shift.queuedTitle')}</Text>
                <Text style={styles.queuedBody}>{t('shift.queuedBody')}</Text>
              </View>
              <Pressable onPress={() => router.replace('/(tabs)')} hitSlop={8}>
                <Text style={styles.queuedLink}>{t('shift.queuedBack')}</Text>
              </Pressable>
            </View>
          ) : null}

          {err ? <Text style={styles.readyError}>{err}</Text> : null}
        </View>
      ) : null}
      <Modal
        visible={preCheckInInfoVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setPreCheckInInfoVisible(false)}
      >
        <View style={styles.infoModalOverlay}>
          <View style={styles.infoModalCard}>
            <View style={styles.infoModalIcon}>
              <Ionicons name="finger-print" size={34} color={colors.primary} />
            </View>
            <Text style={styles.infoModalTitle}>{t('checkInFlow.preCheckInTitle')}</Text>
            <Text style={styles.infoModalSubtitle}>{t('checkInFlow.preCheckInSubtitle')}</Text>

            <View style={styles.modalInstructList}>
              {[
                t('checkInFlow.readyStepDetectBackground'),
                t('checkInFlow.readyStepBiometric'),
              ].map((label, index) => (
                <View key={label} style={styles.modalInstructStep}>
                  <View style={styles.instructNum}>
                    <Text style={styles.instructNumText}>{index + 1}</Text>
                  </View>
                  <Text style={styles.modalInstructText}>{label}</Text>
                </View>
              ))}
            </View>

            <View style={styles.infoModalActions}>
              <Pressable
                style={styles.infoModalSecondaryBtn}
                onPress={() => setPreCheckInInfoVisible(false)}
              >
                <Text style={styles.infoModalSecondaryText}>{t('common.cancel')}</Text>
              </Pressable>
              <Pressable
                style={styles.infoModalPrimaryBtn}
                onPress={() => void beginCheckIn()}
              >
                <Text style={styles.infoModalPrimaryText}>{t('checkInFlow.beginCheckIn')}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
      {showProgressState && (
        <View style={styles.phaseOverlay}>
          <View style={styles.phaseCard}>
            <View style={[styles.phaseIcon, checkInPhase === 'success' && styles.phaseIconSuccess]}>
              {detectingLocation ? (
                <Ionicons name="location-outline" size={44} color={colors.primary} />
              ) : checkInPhase === 'success' ? (
                <Ionicons name="checkmark" size={40} color="#fff" />
              ) : (
                <MaterialCommunityIcons name="fingerprint" size={56} color={colors.primary} />
              )}
            </View>
            <Text style={styles.phaseTitle}>
              {detectingLocation
                ? t('checkInFlow.detectingLocation')
                : checkInPhase === 'success'
                  ? t('checkInFlow.checkedIn')
                  : t('checkInFlow.scanFingerprint')}
            </Text>
            <Text style={styles.phaseDesc}>
              {detectingLocation
                ? t('checkInFlow.detectingLocationDesc')
                : checkInPhase === 'success'
                  ? t('checkInFlow.identityConfirmed')
                  : t('checkInFlow.placeFinger')}
            </Text>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

async function findApprovedGpsRequestId() {
  const res = await api<{ items: RequestItem[] }>('/api/requests/mine').catch(() => ({ items: [] }));
  const approved = res.items.find((item) =>
    item.type === 'gps_mismatch' &&
    item.status === 'approved',
  );
  return approved?._id;
}

async function resolveAddress(latitude: number, longitude: number) {
  const fallback = `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
  const [place] = await Location.reverseGeocodeAsync({ latitude, longitude }).catch(() => []);
  if (!place) return fallback;
  const parts = [place.name, place.street, place.district, place.city, place.region, place.postalCode, place.country]
    .filter(Boolean)
    .map(String);
  return parts.length ? Array.from(new Set(parts)).join(', ') : fallback;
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

function Header({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <View style={styles.header}>
      <Pressable onPress={onBack} hitSlop={10}>
        <Ionicons name="chevron-back" size={24} color={colors.ink} />
      </Pressable>
      <Text style={styles.headerTitle}>{title}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surfaceAlt },
  container: { padding: spacing.lg, gap: spacing.md },
  stateRoot: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.md,
  },
  readyRoot: { flex: 1, backgroundColor: colors.surfaceAlt },
  readyHeader: {
    padding: spacing.lg,
    paddingBottom: spacing.md,
    gap: spacing.md,
  },
  readyTitle: {
    fontSize: 30,
    fontWeight: typography.weights.bold,
    color: colors.ink,
  },
  readySubtitle: {
    marginTop: 2,
    fontSize: typography.sizes.md,
    color: colors.inkMuted,
  },
  readyCenter: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    gap: spacing.lg,
  },
  readyShiftCard: {
    backgroundColor: '#fff',
    borderRadius: radius.xl,
    padding: spacing.lg,
    gap: spacing.sm,
    borderLeftWidth: 4,
    borderLeftColor: colors.primary,
  },
  readyShiftLabel: {
    color: colors.primary,
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.bold,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  readyShiftName: {
    color: colors.ink,
    fontSize: typography.sizes.xl,
    fontWeight: typography.weights.bold,
  },
  readyInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  readyInfoText: {
    color: colors.inkMuted,
    fontSize: typography.sizes.sm,
  },
  readyError: {
    color: colors.danger,
    fontSize: typography.sizes.sm,
    textAlign: 'center',
    paddingHorizontal: spacing.lg,
  },
  instructCard: {
    backgroundColor: '#fff',
    borderRadius: radius.xl,
    padding: spacing.lg,
    gap: spacing.md,
  },
  instructStep: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  instructNum: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  instructNumText: {
    color: '#fff',
    fontWeight: typography.weights.bold,
    fontSize: typography.sizes.sm,
  },
  instructText: {
    flex: 1,
    color: colors.ink,
    fontSize: typography.sizes.md,
    fontWeight: typography.weights.medium,
  },
  infoModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.48)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  infoModalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#fff',
    borderRadius: radius.xl,
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.md,
  },
  infoModalIcon: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoModalTitle: {
    color: colors.ink,
    fontSize: typography.sizes.xl,
    fontWeight: typography.weights.bold,
    textAlign: 'center',
  },
  infoModalSubtitle: {
    color: colors.inkMuted,
    fontSize: typography.sizes.sm,
    textAlign: 'center',
    lineHeight: 20,
  },
  modalInstructList: {
    width: '100%',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  modalInstructStep: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  modalInstructText: {
    flex: 1,
    color: colors.ink,
    fontSize: typography.sizes.md,
    fontWeight: typography.weights.medium,
  },
  infoModalActions: {
    width: '100%',
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  infoModalSecondaryBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
  },
  infoModalSecondaryText: {
    color: colors.ink,
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.semibold,
  },
  infoModalPrimaryBtn: {
    flex: 1.5,
    minHeight: 48,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  infoModalPrimaryText: {
    color: '#fff',
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
    textAlign: 'center',
  },
  readyFooter: {
    padding: spacing.lg,
    paddingBottom: spacing.xl,
  },
  beginBtn: {
    minHeight: 58,
    borderRadius: radius.xl,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  beginBtnDisabled: { opacity: 0.7 },
  beginBtnText: {
    color: '#fff',
    fontSize: typography.sizes.md,
    fontWeight: typography.weights.bold,
  },
  phaseOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15,23,42,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  phaseCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#fff',
    borderRadius: radius.xl,
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.sm,
  },
  phaseIcon: {
    width: 92,
    height: 92,
    borderRadius: 46,
    backgroundColor: colors.primary + '18',
    alignItems: 'center',
    justifyContent: 'center',
  },
  phaseIconSuccess: {
    backgroundColor: colors.success,
  },
  phaseTitle: {
    color: colors.ink,
    fontSize: typography.sizes.xl,
    fontWeight: typography.weights.bold,
    textAlign: 'center',
  },
  phaseDesc: {
    color: colors.inkMuted,
    fontSize: typography.sizes.sm,
    textAlign: 'center',
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.sm },
  headerTitle: { fontSize: typography.sizes.lg, fontWeight: typography.weights.semibold },
  activeNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.primaryLight,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  activeNoticeText: {
    flex: 1,
    color: colors.primaryDark,
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.medium,
  },
  emptyCard: { backgroundColor: '#fff', borderRadius: radius.lg, padding: spacing.lg },
  queuedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: '#FFF7ED',
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: '#FED7AA',
  },
  queuedTitle: { color: '#9A3412', fontWeight: typography.weights.semibold },
  queuedBody: { color: '#9A3412', fontSize: typography.sizes.xs },
  queuedLink: { color: colors.primary, fontWeight: typography.weights.semibold, fontSize: typography.sizes.sm },
  gpsCard: {
    gap: spacing.sm,
    backgroundColor: '#FFFBEB',
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  gpsHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  gpsTitle: { flex: 1, color: '#92400E', fontWeight: typography.weights.semibold, fontSize: typography.sizes.md },
  gpsBody: { color: '#92400E', fontSize: typography.sizes.sm, lineHeight: 20 },
  gpsReasonInput: {
    minHeight: 88,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: '#FCD34D',
    backgroundColor: '#fff',
    padding: spacing.md,
    color: colors.ink,
    textAlignVertical: 'top',
  },
  gpsSuccess: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  gpsSuccessText: { flex: 1, color: colors.success, fontWeight: typography.weights.medium },
});
