import 'dotenv/config';
import { z } from 'zod';

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  JWT_ACCESS_SECRET: z.string().min(16),
  JWT_REFRESH_SECRET: z.string().min(16),
  JWT_ACCESS_TTL: z.string().default('15m'),
  JWT_REFRESH_TTL: z.string().default('30d'),
  WEB_ORIGIN: z.string().default('http://localhost:5173'),
  MOBILE_ORIGIN: z.string().default('*'),
  NOTIFICATIONS_MODE: z.enum(['mock', 'live']).default('mock'),

  // Email (SMTP) - for transactional emails
  // SMTP configuration similar to Acusense
  SMTP_HOST: z.string().default('smtp.gmail.com'),
  SMTP_PORT: z.coerce.number().int().default(587),
  SMTP_SECURE: z.preprocess(
    (val) => val === 'true' || val === true,
    z.boolean().default(false)
  ), // true for 465, false for other ports
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  EMAIL_FROM: z.string().default('noreply@availo.app'),
  EMAIL_FROM_NAME: z.string().default('Availo WorkForce'),
  APP_URL: z.string().default('http://localhost:4000'),

  // Google Places API (New) - server-side only, used for company location search.
  GOOGLE_PLACES_API_KEY: z.string().optional(),

  // Authentica (https://authenticasa.docs.apiary.io)
  AUTHENTICA_BASE_URL: z.string().url().default('https://api.authentica.sa/api/v2'),
  AUTHENTICA_API_KEY: z.string().optional(),
  AUTHENTICA_DEFAULT_CHANNEL: z.enum(['sms', 'whatsapp', 'email']).default('whatsapp'),
  AUTHENTICA_DEFAULT_TEMPLATE_ID: z.coerce.number().int().positive().default(1),
  // Optional local-only escape hatch. Keep false when validating real OTP delivery.
  AUTHENTICA_MOCK_OTP_ENABLED: z.preprocess(
    (val) => val === 'true' || val === true,
    z.boolean().default(false)
  ),
  AUTHENTICA_MOCK_OTP: z.string().regex(/^\d{4,8}$/).default('1234'),
  // Development-only auth bypass. Ignored in production.
  DEV_AUTH_BYPASS_EMAIL: z.string().email().default('arunkumar.kola@syberviz.com'),

  // 32-byte hex key for AES-256-GCM at-rest encryption of biometric samples.
  // BRD §FR-C.07 / §19.3 — auto-generated from JWT_ACCESS_SECRET when absent so
  // dev never needs an extra knob, but production should set this explicitly.
  BIOMETRIC_ENCRYPTION_KEY: z.string().regex(/^[a-fA-F0-9]{64}$/).optional(),
});

const parsed = EnvSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment variables:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
