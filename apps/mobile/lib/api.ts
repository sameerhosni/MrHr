import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

const DEV_API_BASE = 'http://localhost:4000';
const PROD_API_BASE = 'http://8.213.42.249';

// @ts-ignore process is injected by Expo at build time
const ENV_API_BASE = process?.env?.EXPO_PUBLIC_API_URL as string | undefined;
const CONFIG_API_BASE = (Constants.expoConfig?.extra as { apiUrl?: string } | undefined)?.apiUrl;
const RAW_BASE = ENV_API_BASE ?? CONFIG_API_BASE ?? (__DEV__ ? DEV_API_BASE : PROD_API_BASE);

function normalizeApiBase(url: string) {
  const trimmedUrl = url.trim().replace(/\/+$/, '');
  if (trimmedUrl === 'https://8.213.42.249' || trimmedUrl === 'http://8.213.42.249') {
    return 'http://8.213.42.249';
  }
  if (trimmedUrl === 'https://8.213.42.249:4000' || trimmedUrl === 'http://8.213.42.249:4000') {
    return 'http://8.213.42.249';
  }

  const expoHost = Constants.expoConfig?.hostUri?.split(':')[0] ?? Constants.manifest2?.extra?.expoClient?.hostUri?.split(':')[0];
  const isLanHost = expoHost && !['localhost', '127.0.0.1', '::1'].includes(expoHost);

  if (Platform.OS === 'ios' && trimmedUrl.includes('://10.0.2.2')) {
    if (isLanHost) return trimmedUrl.replace('://10.0.2.2', `://${expoHost}`);
    return trimmedUrl.replace('://10.0.2.2', '://localhost');
  }
  if (Platform.OS === 'android' && trimmedUrl.includes('://localhost')) {
    if (isLanHost) return trimmedUrl.replace('://localhost', `://${expoHost}`);
    return trimmedUrl.replace('://localhost', '://10.0.2.2');
  }
  return trimmedUrl;
}

const BASE = normalizeApiBase(RAW_BASE);
const REQUEST_TIMEOUT_MS = 15000;
let unauthorizedHandler: (() => void | Promise<void>) | null = null;
let unauthorizedHandling = false;

export class ApiError extends Error {
  status: number;
  code?: string;
  details?: unknown;
  body?: any;

  constructor(message: string, status: number, body?: any) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = typeof body?.code === 'string'
      ? body.code
      : typeof body?.details?.code === 'string'
        ? body.details.code
        : undefined;
    this.details = body?.details;
    this.body = body;
  }
}

export function setUnauthorizedHandler(handler: (() => void | Promise<void>) | null) {
  unauthorizedHandler = handler;
}

async function fetchWithTimeout(url: string, init: RequestInit = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } catch (error: any) {
    if (error?.name === 'AbortError') {
      throw new Error(`Request timed out after ${REQUEST_TIMEOUT_MS / 1000}s: ${url}`);
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

async function getToken() {
  return AsyncStorage.getItem('availo_access');
}

async function clearSession() {
  await AsyncStorage.multiRemove(['availo_access', 'availo_refresh', 'availo_user']);
}

async function handleUnauthorized() {
  await clearSession();
  if (!unauthorizedHandler || unauthorizedHandling) return;
  unauthorizedHandling = true;
  try {
    await unauthorizedHandler();
  } finally {
    unauthorizedHandling = false;
  }
}

function isAuthEndpoint(path: string) {
  return path.startsWith('/api/auth/otp/') ||
    path.startsWith('/api/auth/refresh');
}

async function refreshAccessToken() {
  const refreshToken = await AsyncStorage.getItem('availo_refresh');
  if (!refreshToken) return null;

  const res = await fetchWithTimeout(`${BASE}/api/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  });
  if (!res.ok) {
    await clearSession();
    return null;
  }
  const body = (await res.json()) as { accessToken: string };
  await AsyncStorage.setItem('availo_access', body.accessToken);
  return body.accessToken;
}

async function authedFetch(path: string, init: RequestInit = {}, token?: string | null) {
  const accessToken = token ?? (await getToken());
  return fetchWithTimeout(`${BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...(init.headers ?? {}),
    },
  });
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res = await authedFetch(path, init);
  if (res.status === 401) {
    const token = await refreshAccessToken();
    if (token) res = await authedFetch(path, init, token);
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    if (res.status === 401) {
      const error = String(body?.error ?? '');
      if (!isAuthEndpoint(path) || /missing bearer token/i.test(error)) {
        await handleUnauthorized();
      } else {
        await clearSession();
      }
    }
    throw new ApiError(body?.error ?? `HTTP ${res.status}`, res.status, body);
  }
  return res.json() as Promise<T>;
}

export async function getAccessTokenWithRefresh() {
  const token = await getToken();
  if (token) return token;
  return refreshAccessToken();
}

export async function refreshAccessTokenForAuth() {
  return refreshAccessToken();
}

export const API_BASE = BASE;
