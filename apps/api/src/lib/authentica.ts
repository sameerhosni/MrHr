/**
 * Authentica REST client.
 *
 * Docs: https://authenticasa.docs.apiary.io/#reference
 * - All requests authenticate with `X-Authorization: <api key>` (no `Bearer ` prefix).
 * - Mock OTP is opt-in via `AUTHENTICA_MOCK_OTP_ENABLED=true` and only works
 *   outside production. By default, OTP sign-in always calls Authentica and
 *   fails loudly if delivery is unavailable.
 *
 * Note: Authentica's `/verify-otp` does NOT correlate to a request id — it just
 * verifies a (phone|email, otp) pair against the most recent OTP they sent. We
 * still keep our own `OtpRequest` row for rate limiting + audit.
 */
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { HttpError, badRequest } from './errors.js';

export type Channel = 'sms' | 'whatsapp' | 'email';

export type SendOtpInput = {
  method?: Channel;
  phone?: string;
  email?: string;
  templateId?: number;
  fallbackPhone?: string;
  fallbackEmail?: string;
  /** Pre-generated OTP. When omitted Authentica generates one. We let Authentica generate. */
  otp?: string;
};

export type VerifyOtpInput = {
  phone?: string;
  email?: string;
  otp: string;
};

export type VerifyByFaceInput = {
  userId: string;
  registeredFaceImage: string;
  queryFaceImage: string;
};

export type VerifyByVoiceInput = {
  userId: string;
  registeredAudio: string;
  queryAudio: string;
};

const KEY = () => env.AUTHENTICA_API_KEY?.trim() || '';
export const AUTHENTICA_LIVE = () => KEY().length > 0;
export const AUTHENTICA_MOCK_ENABLED = () => env.AUTHENTICA_MOCK_OTP_ENABLED;
const DEV_OTP_BYPASS_ENABLED = AUTHENTICA_MOCK_ENABLED;

function assertOtpConfigured() {
  if (!AUTHENTICA_LIVE()) {
    throw new HttpError(500, 'Authentica API key is not configured; real OTP delivery is disabled');
  }
}

async function call(path: string, init?: RequestInit) {
  const res = await fetch(`${env.AUTHENTICA_BASE_URL}${path}`, {
    ...init,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'X-Authorization': KEY(),
      ...(init?.headers ?? {}),
    },
  });
  const text = await res.text();
  let body: any = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = { raw: text };
  }
  if (!res.ok) {
    const msg = body?.errors?.[0]?.message ?? body?.message ?? `Authentica HTTP ${res.status}`;
    logger.warn({ path, status: res.status, body }, 'authentica.error');
    throw new HttpError(res.status, `Authentica: ${msg}`, body);
  }
  return body;
}

/** Format phone to E.164 (`+CCNNNNNNNNNN`). Throws if it can't be normalized. */
export function normalizePhone(raw: string): string {
  const trimmed = raw.replace(/[\s()-]/g, '');
  // Saudi default: 05xxxxxxxx → +9665xxxxxxxx
  if (/^05\d{8}$/.test(trimmed)) return '+966' + trimmed.slice(1);
  // 9665xxxxxxxx → +9665xxxxxxxx
  if (/^9665\d{8}$/.test(trimmed)) return '+' + trimmed;
  // already normalized
  if (/^\+\d{10,15}$/.test(trimmed)) return trimmed;
  throw badRequest('Invalid phone number — expected international format like +9665XXXXXXXX');
}

export function isEmail(s: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
}

// ---------- API methods ----------

export async function sendOtp(input: SendOtpInput): Promise<void> {
  if (DEV_OTP_BYPASS_ENABLED()) {
    logger.warn(
      { method: input.method, phone: input.phone, email: input.email, mockOtp: env.AUTHENTICA_MOCK_OTP },
      '[authentica:dev-bypass] sendOtp — use AUTHENTICA_MOCK_OTP to verify in dev',
    );
    return;
  }
  assertOtpConfigured();
  const balance = await getBalance().catch((err) => {
    logger.warn({ err: String(err?.message ?? err) }, 'authentica.balance_check_failed');
    return null;
  });
  if (balance !== null && balance <= 0) {
    throw new HttpError(402, 'Authentica OTP delivery balance is 0.00. Please recharge Authentica to send OTP emails.');
  }

  const body = await call('/send-otp', {
    method: 'POST',
    body: JSON.stringify({
      method: input.method,
      phone: input.phone,
      email: input.email,
      template_id: input.templateId,
      fallback_phone: input.fallbackPhone,
      fallback_email: input.fallbackEmail,
      otp: input.otp,
    }),
  });
  if (body?.status === false) {
    const msg = body?.errors?.[0]?.message ?? body?.message ?? 'OTP was not accepted by Authentica';
    logger.warn({ method: input.method, phone: input.phone, email: input.email, body }, 'authentica.send_otp_rejected');
    throw new HttpError(502, `Authentica: ${msg}`, body);
  }
  logger.info({ method: input.method, phone: input.phone, email: input.email }, 'authentica.send_otp_sent');
}

export async function verifyOtp(input: VerifyOtpInput): Promise<boolean> {
  if (DEV_OTP_BYPASS_ENABLED()) {
    return input.otp === env.AUTHENTICA_MOCK_OTP;
  }
  assertOtpConfigured();
  try {
    const body = await call('/verify-otp', {
      method: 'POST',
      body: JSON.stringify({
        phone: input.phone,
        email: input.email,
        otp: input.otp,
      }),
    });
    return !!body?.status;
  } catch (err: any) {
    if (err instanceof HttpError && (err.status === 400 || err.status === 422)) return false;
    throw err;
  }
}

export async function verifyByFace(input: VerifyByFaceInput): Promise<boolean> {
  if (!AUTHENTICA_LIVE()) {
    logger.warn({ userId: input.userId }, '[authentica:mock] verifyByFace returns true');
    return true;
  }
  const body = await call('/verify-by-face', {
    method: 'POST',
    body: JSON.stringify({
      user_id: input.userId,
      registered_face_image: input.registeredFaceImage,
      query_face_image: input.queryFaceImage,
    }),
  });
  // API returns the string "True" or "False" (per docs).
  const result = body?.data?.result;
  return result === true || result === 'True' || result === 'true';
}

export async function verifyByVoice(input: VerifyByVoiceInput): Promise<boolean> {
  if (!AUTHENTICA_LIVE()) {
    logger.warn({ userId: input.userId }, '[authentica:mock] verifyByVoice returns true');
    return true;
  }
  const body = await call('/verify-by-voice', {
    method: 'POST',
    body: JSON.stringify({
      user_id: input.userId,
      registered_audio: input.registeredAudio,
      query_audio: input.queryAudio,
    }),
  });
  const result = body?.data?.result;
  return result === true || result === 'true' || result === 'True';
}

export async function getBalance(): Promise<number | null> {
  if (!AUTHENTICA_LIVE()) return null;
  const body = await call('/balance', { method: 'GET' });
  return body?.data?.balance ?? null;
}
