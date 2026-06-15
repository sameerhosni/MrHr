import { useEffect } from 'react';
import { Stack, SplashScreen, useRouter, useSegments } from 'expo-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';

import { useAuth } from '../lib/auth';
import { useMilestoneBus } from '../lib/milestoneBus';
import { MilestoneToast } from '../components/MilestoneToast';
import { AhaMomentModal } from '../components/AhaMomentModal';
import { StreakShareModalHost } from '../components/StreakShareModalHost';
import { bootstrapI18n } from '../lib/i18n';
import { registerPushTokenOnce } from '../lib/push';
import { syncQueue } from '../lib/offlineQueue';

import { ErrorBoundary } from '../components/ErrorBoundary';
import { AppProvider } from '../context/AppContext';

SplashScreen.preventAutoHideAsync().catch(() => {});

const qc = new QueryClient();

export default function RootLayout() {
  const { user, ready, hydrate } = useAuth();
  const router = useRouter();
  const segments = useSegments();
  const milestone = useMilestoneBus((s) => s.current);
  const clearMilestone = useMilestoneBus((s) => s.clear);

  useEffect(() => {
    Promise.all([bootstrapI18n(), hydrate()]).finally(() =>
      SplashScreen.hideAsync().catch(() => {}),
    );
  }, [hydrate]);

  useEffect(() => {
    if (!ready) return;
    const inAuthGroup = segments[0] === '(tabs)' || segments[0] === 'active-shift';
    if (!user && inAuthGroup) router.replace('/login');
    if (user && segments[0] === 'welcome') {
      const firstCheckInDone =
        user.milestonesCompleted?.includes('check-in') ||
        user.milestonesCompleted?.includes('first-checkin') ||
        user.milestonesCompleted?.includes('first_check_in') ||
        user.hasCheckedOutOnce;
      router.replace(!user.hasBiometric ? '/biometric-setup' : firstCheckInDone ? '/(tabs)' : '/journey-overview');
    }
  }, [user, ready, segments, router]);

  // BRD §FR-H.02 — register Expo push token after sign-in. Best-effort; never blocks UI.
  useEffect(() => {
    if (!ready || !user) return;
    void registerPushTokenOnce();
    // BRD §FR-D.08 — drain any check-ins/outs that were queued while offline.
    void syncQueue();
  }, [ready, user?.id]);

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <QueryClientProvider client={qc}>
          <AppProvider>
            <StatusBar style="dark" />
            <View style={{ flex: 1 }}>
              <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#F6F7FB' } }} />
              {milestone && (
                <MilestoneToast
                  label={milestone.label}
                  points={milestone.points}
                  onDone={clearMilestone}
                />
              )}
              <AhaMomentModal />
              <StreakShareModalHost />
            </View>
          </AppProvider>
        </QueryClientProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
