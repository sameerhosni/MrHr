const BASE = import.meta.env.VITE_API_URL ?? '';

function getToken() {
  return localStorage.getItem('availo_access') ?? '';
}

function clearSession() {
  localStorage.removeItem('availo_access');
  localStorage.removeItem('availo_refresh');
  localStorage.removeItem('availo_user');
}

async function refreshAccessToken() {
  const refreshToken = localStorage.getItem('availo_refresh');
  if (!refreshToken) return null;

  const res = await fetch(`${BASE}/api/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  });
  if (!res.ok) {
    clearSession();
    return null;
  }
  const body = (await res.json()) as { accessToken: string };
  localStorage.setItem('availo_access', body.accessToken);
  return body.accessToken;
}

async function authedFetch(pathOrUrl: string, init: RequestInit = {}, token = getToken()) {
  const url = pathOrUrl.startsWith('http') ? pathOrUrl : `${BASE}${pathOrUrl}`;
  return fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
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
    if (res.status === 401) clearSession();
    throw new Error(body?.error ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export async function downloadApi(pathOrUrl: string): Promise<Response> {
  let res = await authedFetch(pathOrUrl);
  if (res.status === 401) {
    const token = await refreshAccessToken();
    if (token) res = await authedFetch(pathOrUrl, {}, token);
  }
  if (res.status === 401) clearSession();
  return res;
}

export function currentAccessToken() {
  return getToken();
}
