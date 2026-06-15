import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import * as LocalAuth from 'expo-local-authentication';
import * as Location from 'expo-location';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '../hooks/useColors';
import { Location as AppLocation, useApp } from '../context/AppContext';
import { LocationConfirmModal } from './LocationConfirmModal';

interface CheckInFlowProps {
  active: boolean;
  userRole: 'employee' | 'manager' | 'admin';
  onComplete: (location: AppLocation) => void;
  onCancel: () => void;
}

function haversineMetres(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) {
  const earthRadius = 6_371_000;
  const toRad = (value: number) => (value * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * earthRadius * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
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

export function CheckInFlow({ active, userRole, onComplete, onCancel }: CheckInFlowProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { company, completedMilestones, completeMilestone, refreshCompany } = useApp();
  const detectRequestRef = useRef(0);
  const biometricIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const biometricCompleteTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [step, setStep] = useState<'idle' | 'detecting' | 'location_confirm' | 'location_blocked' | 'biometric' | 'done'>('idle');
  const [detectedLocation, setDetectedLocation] = useState<AppLocation | null>(null);
  const [locationError, setLocationError] = useState<{ distance: number; radius: number } | null>(null);
  const [locationDetectError, setLocationDetectError] = useState('');
  const [biometricProgress, setBiometricProgress] = useState(0);
  const [biometricDone, setBiometricDone] = useState(false);
  const [biometricError, setBiometricError] = useState('');
  const [biometricBusy, setBiometricBusy] = useState(false);

  const clearBiometricTimers = () => {
    if (biometricIntervalRef.current) clearInterval(biometricIntervalRef.current);
    if (biometricCompleteTimeoutRef.current) clearTimeout(biometricCompleteTimeoutRef.current);
    biometricIntervalRef.current = null;
    biometricCompleteTimeoutRef.current = null;
  };

  useEffect(() => {
    if (active && step === 'idle') {
      void detectLocation();
    }
  }, [active, step]);

  useEffect(() => {
    if (!active) {
      detectRequestRef.current += 1;
      clearBiometricTimers();
      setStep('idle');
    }
    return clearBiometricTimers;
  }, [active]);

  const getPrimaryLocation = (sourceCompany = company): AppLocation => {
    const primary = sourceCompany?.locations?.[0];
    return {
      id: primary?.id ?? 'loc1',
      name: sourceCompany?.officeName ?? primary?.name ?? 'Main Office',
      address: primary?.address ?? '123 Business Ave, New York, NY',
      latitude: primary?.latitude ?? 40.7128,
      longitude: primary?.longitude ?? -74.006,
      radiusMeters: primary?.radiusMeters ?? 150,
    };
  };

  const validateInsideCompanyRange = async (location: AppLocation) => {
    const freshCompany = await refreshCompany();
    const primary = getPrimaryLocation(freshCompany ?? company);
    const radius = primary.radiusMeters ?? 150;
    const distance = haversineMetres(
      { latitude: location.latitude, longitude: location.longitude },
      { latitude: primary.latitude, longitude: primary.longitude },
    );
    if (distance > radius) {
      setLocationError({ distance: Math.round(distance), radius });
      setStep('location_blocked');
      return false;
    }
    setLocationError(null);
    return true;
  };

  const detectLocation = async () => {
    const requestId = detectRequestRef.current + 1;
    detectRequestRef.current = requestId;
    setStep('detecting');
    setLocationDetectError('');
    let loc = getPrimaryLocation();
    try {
      if (Platform.OS !== 'web') {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          throw new Error(t('checkInFlow.locationRequired'));
        }
        const position = await getFastCurrentPosition();
        const fallbackAddress = `${position.coords.latitude.toFixed(5)}, ${position.coords.longitude.toFixed(5)}`;
        loc = {
          ...loc,
          id: 'current-location',
          name: t('locationConfirm.currentLocation'),
          address: fallbackAddress,
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        };
        if (userRole === 'employee' && !completedMilestones['location-access']) {
          await completeMilestone('location-access');
        }
      }
    } catch (error: any) {
      if (detectRequestRef.current !== requestId) return;
      setLocationDetectError(error?.message ?? t('checkInFlow.locationDetectFailed'));
      setLocationError(null);
      setStep('location_blocked');
      return;
    }
    if (detectRequestRef.current !== requestId) return;
    setDetectedLocation(loc);
    setStep('location_confirm');

    if (Platform.OS !== 'web') {
      resolveAddress(loc.latitude, loc.longitude)
        .then((address) => {
          if (detectRequestRef.current !== requestId) return;
          setDetectedLocation((current) =>
            current?.id === loc.id && current.latitude === loc.latitude && current.longitude === loc.longitude
              ? { ...current, address }
              : current,
          );
        })
        .catch(() => null);
    }
  };

  const handleLocationConfirmed = (location: AppLocation) => {
    setDetectedLocation(location);
    void (async () => {
      if (!(await validateInsideCompanyRange(location))) return;
      setStep('biometric');
      void verifyBiometric(location);
    })();
  };

  const verifyBiometric = async (location: AppLocation) => {
    clearBiometricTimers();
    setBiometricProgress(0);
    setBiometricDone(false);
    setBiometricError('');
    setBiometricBusy(true);
    let p = 0;
    biometricIntervalRef.current = setInterval(() => {
      p = Math.min(0.85, p + 0.04);
      setBiometricProgress(p);
    }, 80);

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

      clearBiometricTimers();
      setBiometricProgress(1);
      setBiometricDone(true);
      if (Platform.OS !== 'web') {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => null);
      }
      biometricCompleteTimeoutRef.current = setTimeout(() => {
        setStep('done');
        biometricCompleteTimeoutRef.current = setTimeout(() => {
          onComplete(location);
        }, 700);
      }, 450);
    } catch (error: any) {
      clearBiometricTimers();
      setBiometricProgress(0);
      setBiometricDone(false);
      setBiometricError(error?.message ?? t('checkInFlow.biometricFailed'));
    } finally {
      setBiometricBusy(false);
    }
  };

  const handleCancel = () => {
    detectRequestRef.current += 1;
    clearBiometricTimers();
    setStep('idle');
    setLocationError(null);
    setLocationDetectError('');
    setBiometricError('');
    setBiometricBusy(false);
    onCancel();
  };

  const s = styles(colors, insets);

  return (
    <>
      <Modal visible={step === 'detecting'} transparent animationType="fade" onRequestClose={handleCancel}>
        <View style={s.overlay}>
          <View style={s.card}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={s.title}>{t('checkInFlow.detectingLocation')}</Text>
            <Text style={s.desc}>{t('checkInFlow.detectingLocationDesc')}</Text>
            <TouchableOpacity style={s.cancelBtn} onPress={handleCancel} activeOpacity={0.85}>
              <Text style={s.cancelText}>{t('common.cancel')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <LocationConfirmModal
        visible={step === 'location_confirm'}
        detectedLocation={detectedLocation}
        userRole={userRole}
        onConfirm={handleLocationConfirmed}
        onClose={handleCancel}
      />

      <Modal visible={step === 'location_blocked'} transparent animationType="fade" onRequestClose={handleCancel}>
        <View style={s.overlay}>
          <View style={s.card}>
            <View style={s.locationBlockedIcon}>
              <MaterialCommunityIcons name="map-marker-off" size={40} color={colors.warning} />
            </View>
            <Text style={s.title}>{t('shift.gpsMismatchTitle')}</Text>
            <Text style={s.desc}>
              {locationDetectError ||
                t('shift.gpsMismatchBody', {
                  distance: locationError?.distance ?? '--',
                  radius: locationError?.radius ?? '--',
                })}
            </Text>
            <View style={s.actionsRow}>
              <TouchableOpacity style={s.secondaryBtn} onPress={handleCancel} activeOpacity={0.85}>
                <Text style={s.secondaryBtnText}>{t('common.cancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.primaryBtn} onPress={() => void detectLocation()} activeOpacity={0.85}>
                <Text style={s.primaryBtnText}>{t('common.retry')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={step === 'biometric'} transparent animationType="fade" onRequestClose={handleCancel}>
        <View style={s.overlay}>
          <View style={s.card}>
            <View style={[s.fingerRing, { borderColor: biometricDone ? colors.success : colors.primary }]}>
              <MaterialCommunityIcons
                name="fingerprint"
                size={68}
                color={biometricDone ? colors.success : colors.primary}
              />
            </View>
            <Text style={s.title}>{biometricDone ? t('checkInFlow.verified') : t('checkInFlow.scanFingerprint')}</Text>
            <Text style={s.desc}>
              {biometricDone
                ? t('checkInFlow.identityConfirmed')
                : t('checkInFlow.placeFinger')}
            </Text>
            {biometricError ? <Text style={s.errorText}>{biometricError}</Text> : null}
            <View style={s.progressTrack}>
              <View
                style={[
                  s.progressFill,
                  {
                    width: `${biometricProgress * 100}%` as any,
                    backgroundColor: biometricDone ? colors.success : colors.primary,
                  },
                ]}
              />
            </View>
            {biometricError ? (
              <View style={s.actionsRow}>
                <TouchableOpacity style={s.secondaryBtn} onPress={handleCancel} activeOpacity={0.85}>
                  <Text style={s.secondaryBtnText}>{t('common.cancel')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[s.primaryBtn, biometricBusy && s.disabledBtn]}
                  onPress={() => detectedLocation && void verifyBiometric(detectedLocation)}
                  activeOpacity={0.85}
                  disabled={biometricBusy || !detectedLocation}
                >
                  <Text style={s.primaryBtnText}>{t('common.retry')}</Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </View>
        </View>
      </Modal>

      <Modal visible={step === 'done'} transparent animationType="fade">
        <View style={s.overlay}>
          <View style={s.card}>
            <View style={[s.successCircle, { backgroundColor: colors.success }]}>
              <Feather name="check" size={40} color="#fff" />
            </View>
            <Text style={s.title}>{t('checkInFlow.checkedIn')}</Text>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = (colors: ReturnType<typeof useColors>, insets: ReturnType<typeof useSafeAreaInsets>) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.6)',
      justifyContent: 'center',
      alignItems: 'center',
      padding: 28,
    },
    card: {
      backgroundColor: colors.card,
      borderRadius: 24,
      padding: 32,
      alignItems: 'center',
      gap: 16,
      width: '100%',
    },
    title: {
      fontSize: 20,
      fontWeight: '700',
      color: colors.foreground,
    },
    desc: {
      fontSize: 14,
      color: colors.mutedForeground,
      textAlign: 'center',
    },
    cancelBtn: {
      marginTop: 4,
      minWidth: 132,
      height: 44,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.background,
    },
    cancelText: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.foreground,
    },
    fingerRing: {
      width: 120,
      height: 120,
      borderRadius: 60,
      borderWidth: 4,
      alignItems: 'center',
      justifyContent: 'center',
    },
    progressTrack: {
      width: '100%',
      height: 4,
      backgroundColor: colors.muted,
      borderRadius: 2,
      overflow: 'hidden',
    },
    progressFill: {
      height: 4,
      borderRadius: 2,
    },
    successCircle: {
      width: 90,
      height: 90,
      borderRadius: 45,
      alignItems: 'center',
      justifyContent: 'center',
    },
    locationBlockedIcon: {
      width: 76,
      height: 76,
      borderRadius: 38,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.warning + '18',
    },
    errorText: {
      fontSize: 13,
      color: colors.destructive,
      textAlign: 'center',
    },
    actionsRow: {
      flexDirection: 'row',
      gap: 10,
      width: '100%',
    },
    secondaryBtn: {
      flex: 1,
      height: 46,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.background,
    },
    secondaryBtnText: {
      fontSize: 15,
      fontWeight: '800',
      color: colors.foreground,
    },
    primaryBtn: {
      flex: 1,
      height: 46,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.primary,
    },
    primaryBtnText: {
      fontSize: 15,
      fontWeight: '800',
      color: '#fff',
    },
    disabledBtn: {
      opacity: 0.5,
    },
  });
