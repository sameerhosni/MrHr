import { useState } from 'react';
import { Platform, View, Text, StyleSheet, TextInput, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Device from 'expo-device';
import * as Location from 'expo-location';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { colors, radius, spacing, typography } from '../lib/theme';
import { Button } from '../components/Button';
import { api } from '../lib/api';
import { useApp } from '../context/AppContext';

const LOCATION_TIMEOUT_MS = 12000;
const QUICK_LOCATION_TIMEOUT_MS = 5000;
const EMULATOR_DEFAULT_COORDS = { lat: 12.9716, lng: 77.5946 };

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('LOCATION_TIMEOUT')), timeoutMs);
    promise
      .then(resolve)
      .catch(reject)
      .finally(() => clearTimeout(timer));
  });
}

function watchLocationOnce(timeoutMs: number): Promise<Location.LocationObject> {
  return new Promise((resolve, reject) => {
    let settled = false;
    let subscription: Location.LocationSubscription | null = null;

    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      subscription?.remove();
      fn();
    };

    const timer = setTimeout(() => {
      finish(() => reject(new Error('LOCATION_TIMEOUT')));
    }, timeoutMs);

    Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.Balanced,
        timeInterval: 1000,
        distanceInterval: 0,
      },
      (position) => {
        finish(() => resolve(position));
      },
    )
      .then((nextSubscription) => {
        subscription = nextSubscription;
        if (settled) {
          subscription.remove();
        }
      })
      .catch((error) => {
        finish(() => reject(error));
      });
  });
}

export default function LocationSetup() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ returnTo?: string }>();
  const { completeMilestone } = useApp();
  const isEmulator = !Device.isDevice;
  const [label, setLabel] = useState('Head Office');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(
    isEmulator ? EMULATOR_DEFAULT_COORDS : null,
  );
  const [busy, setBusy] = useState(false);
  const [detecting, setDetecting] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  function applyCoords(nextCoords: { lat: number; lng: number }) {
    setCoords(nextCoords);
  }

  async function detect() {
    if (detecting) return;
    setErr(null);
    setDetecting(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) {
        setErr(t('location.permissionDenied'));
        return;
      }

      if (Platform.OS === 'android') {
        await Location.enableNetworkProviderAsync().catch(() => undefined);
      }

      const servicesEnabled = await Location.hasServicesEnabledAsync().catch(() => true);
      if (!servicesEnabled) {
        setErr(t('location.servicesDisabled'));
        return;
      }

      const lastKnown = await Location.getLastKnownPositionAsync({
        maxAge: 60 * 60 * 1000,
        requiredAccuracy: 10000,
      }).catch(() => null);

      if (lastKnown) {
        applyCoords({ lat: lastKnown.coords.latitude, lng: lastKnown.coords.longitude });
        return;
      }

      const lowAccuracyPosition = await withTimeout(
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Lowest }),
        QUICK_LOCATION_TIMEOUT_MS,
      ).catch(() => null);

      const currentPosition = lowAccuracyPosition ?? await withTimeout(
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
        QUICK_LOCATION_TIMEOUT_MS,
      ).catch(() => null);

      const pos = currentPosition ?? await watchLocationOnce(
        LOCATION_TIMEOUT_MS,
      );
      applyCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
    } catch (e: any) {
      setErr(e?.message === 'LOCATION_TIMEOUT' ? t('location.timeout') : t('location.detectError'));
    } finally {
      setDetecting(false);
    }
  }

  async function save() {
    if (!coords) {
      setErr(t('location.detectFirst'));
      return;
    }
    setBusy(true);
    try {
      await api('/api/company/location', {
        method: 'POST',
        body: JSON.stringify({ label, latitude: coords.lat, longitude: coords.lng, radiusMeters: 100 }),
      });
      await completeMilestone('location-access');
      router.replace((params.returnTo as any) || '/account-complete');
    } catch (e: any) {
      setErr(e.message ?? t('location.saveError'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={10} style={styles.backButton}>
            <Ionicons name="chevron-back" size={24} color={colors.ink} />
          </Pressable>
        </View>
        <Text style={styles.step}>{t('location.step2')}</Text>
        <Text style={styles.title}>{t('location.title')}</Text>
        <Text style={styles.sub}>{t('location.sub')}</Text>

        <View style={styles.field}>
          <Text style={styles.label}>{t('location.label')}</Text>
          <TextInput value={label} onChangeText={setLabel} style={styles.input} />
        </View>

        <View style={styles.mapStub}>
          <Ionicons name="location-outline" size={40} color={colors.primary} />
          <Text style={{ color: colors.inkMuted }}>
            {coords ? `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}` : t('location.noneDetected')}
          </Text>
        </View>

        {err && <Text style={{ color: colors.danger }}>{err}</Text>}

        <Button title={detecting ? t('location.detecting') : t('location.detect')} variant="secondary" onPress={detect} loading={detecting} />
        <Button title={t('location.saveContinue')} onPress={save} loading={busy} disabled={!coords || detecting} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surfaceAlt },
  container: { flex: 1, padding: spacing.xl, gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', minHeight: 32 },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: colors.border,
  },
  step: { color: colors.primary, fontWeight: typography.weights.semibold, fontSize: typography.sizes.sm },
  title: { fontSize: typography.sizes.xxl, fontWeight: typography.weights.bold, color: colors.ink },
  sub: { fontSize: typography.sizes.md, color: colors.inkMuted },
  field: { gap: 4 },
  label: { fontSize: typography.sizes.sm, color: colors.inkMuted, fontWeight: typography.weights.medium },
  input: {
    backgroundColor: '#fff',
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: colors.border,
    fontSize: typography.sizes.md,
  },
  mapStub: {
    height: 180,
    borderRadius: radius.xl,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
});
