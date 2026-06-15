import { Platform } from 'react-native';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from './api';

/**
 * BRD §FR-H.02 — registers the device's Expo push token with our API once the
 * user has signed in. Idempotent: same token is upserted, never duplicated.
 *
 * NOTE: expo-notifications remote push support was removed from Expo Go in SDK 53.
 * This module is a no-op in Expo Go and only works in standalone/dev builds.
 */

const STORAGE_KEY = 'availo_push_token';

function isExpoGo(): boolean {
  return Constants.executionEnvironment === 'expoClient';
}

export async function registerPushTokenOnce(): Promise<string | null> {
  if (isExpoGo()) return null; // Push not available in Expo Go SDK 53+

  // Dynamic import — module has side-effects that throw in Expo Go,
  // so we only load it after confirming we're not in Expo Go.
  let Notifications: typeof import('expo-notifications');
  try {
    Notifications = await import('expo-notifications');
  } catch {
    return null;
  }

  if (!Device.isDevice) return null; // Simulators can't get APNs/FCM tokens.

  try {
    const existing = await Notifications.getPermissionsAsync() as any;
    let granted = existing.granted || existing.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
    if (!granted) {
      const req = await Notifications.requestPermissionsAsync() as any;
      granted = req.granted;
    }
    if (!granted) return null;

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Default',
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }

    const projectId =
      (Constants.expoConfig?.extra as any)?.eas?.projectId ??
      (Constants as any)?.easConfig?.projectId ??
      undefined;
    // Expo requires a project-scoped token. Until EAS is configured, skip this
    // best-effort registration instead of invoking the deprecated unscoped call.
    if (!projectId) return null;
    const tokenResp = await Notifications.getExpoPushTokenAsync({ projectId });
    const token = tokenResp.data;
    if (!token) return null;

    const last = await AsyncStorage.getItem(STORAGE_KEY);
    if (last === token) return token; // Already registered this device.

    await api('/api/push/register', {
      method: 'POST',
      body: JSON.stringify({
        expoPushToken: token,
        platform: Platform.OS as 'ios' | 'android',
        deviceName: Device.deviceName ?? null,
        appVersion: Constants.expoConfig?.version ?? null,
      }),
    });
    await AsyncStorage.setItem(STORAGE_KEY, token);
    return token;
  } catch {
    // Push registration is best-effort; never block app start on it.
    return null;
  }
}

export async function clearStoredPushToken() {
  await AsyncStorage.removeItem(STORAGE_KEY);
}
