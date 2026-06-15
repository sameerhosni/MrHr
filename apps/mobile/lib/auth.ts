import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { create } from 'zustand';
import type { AuthUser, AuthResponse } from '@availo/shared';
import { API_BASE, api, refreshAccessTokenForAuth, setUnauthorizedHandler } from './api';

export type OtpStartResponse = {
  channel: 'sms' | 'whatsapp' | 'email';
  destination: string;
  expiresAt: string;
  mockOtp?: string;
};

type OtpStartInput = { phone?: string; email?: string; channel?: 'sms' | 'whatsapp' | 'email' };

const OTP_START_PATH = '/api/auth/otp/start';

function parseJsonOrText(text: string) {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

type AuthState = {
  user: AuthUser | null;
  ready: boolean;
  hydrate: () => Promise<void>;
  startOtp: (input: OtpStartInput) => Promise<OtpStartResponse>;
  verifyOtp: (input: {
    phone?: string;
    email?: string;
    otp: string;
    inviteToken?: string;
    companyCode?: string;
    companyName?: string;
    name?: string;
  }) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
};

export const useAuth = create<AuthState>((set) => ({
  user: null,
  ready: false,
  hydrate: async () => {
    const raw = await AsyncStorage.getItem('availo_user');
    let user = raw ? JSON.parse(raw) : null;
    if (user) {
      const refreshed = await refreshAccessTokenForAuth()
        .then(() => api<{ user: AuthUser }>('/api/auth/me'))
        .catch(() => null);
      if (refreshed?.user) {
        user = refreshed.user;
        await AsyncStorage.setItem('availo_user', JSON.stringify(user));
      }
    }
    set({ user, ready: true });
  },
  startOtp: async (input: OtpStartInput) => {
    const url = `${API_BASE}${OTP_START_PATH}`;
    const startedAt = Date.now();

    console.log('[auth:otp:start] request', {
      method: 'POST',
      url,
      body: input,
    });

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(input),
      });
      const text = await res.text();
      const body = parseJsonOrText(text);

      console.log('[auth:otp:start] response', {
        url,
        status: res.status,
        ok: res.ok,
        durationMs: Date.now() - startedAt,
        body,
      });

      if (!res.ok) {
        throw new Error(typeof body === 'object' && body && 'error' in body ? String(body.error) : `HTTP ${res.status}`);
      }

      return body as OtpStartResponse;
    } catch (err: any) {
      console.log('[auth:otp:start] error', {
        url,
        durationMs: Date.now() - startedAt,
        message: err?.message ?? String(err),
      });
      throw err;
    }
  },
  verifyOtp: async (input) => {
    const res = await api<AuthResponse>('/api/auth/otp/verify', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    await persist(res);
    set({ user: res.user });
    return res.user;
  },
  logout: async () => {
    await AsyncStorage.multiRemove(['availo_access', 'availo_refresh', 'availo_user']);
    set({ user: null });
  },
  refreshUser: async () => {
    const res = await api<{ user: AuthUser }>('/api/auth/me');
    await AsyncStorage.setItem('availo_user', JSON.stringify(res.user));
    set({ user: res.user });
  },
}));

setUnauthorizedHandler(async () => {
  await AsyncStorage.multiRemove(['availo_access', 'availo_refresh', 'availo_user', 'appState']);
  useAuth.setState({ user: null, ready: true });
  router.replace('/login');
});

async function persist(res: AuthResponse) {
  await AsyncStorage.multiSet([
    ['availo_access', res.accessToken],
    ['availo_refresh', res.refreshToken],
    ['availo_user', JSON.stringify(res.user)],
  ]);
}
