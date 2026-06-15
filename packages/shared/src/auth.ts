import { z } from 'zod';
import { RoleSchema } from './common.js';

export const AuthUserSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string().email(),
  role: RoleSchema,
  companyId: z.string(),
  hasBiometric: z.boolean(),
  biometrics: z.array(z.enum(['fingerprint', 'face_id', 'voice'])).default([]),
  biometricPrivacyAccepted: z.boolean().default(false),
  biometricPrivacyVersion: z.string().nullable().default(null),
  dismissedBoostSecurityPrompt: z.boolean().default(false),
  hasCheckedOutOnce: z.boolean().default(false),
  checkInCount: z.number().default(0),
  balancePoints: z.number(),
  totalPoints: z.number(),
  streakDays: z.number(),
  badge: z.string(),
  track: z.enum(['admin', 'employee']),
  milestonesCompleted: z.array(z.string()),
  totalMilestones: z.number().int(),
});
export type AuthUser = z.infer<typeof AuthUserSchema>;

export const AuthResponseSchema = z.object({
  user: AuthUserSchema,
  accessToken: z.string(),
  refreshToken: z.string(),
});
export type AuthResponse = z.infer<typeof AuthResponseSchema>;

export const RefreshSchema = z.object({
  refreshToken: z.string(),
});

// ---------- Authentica OTP login (BRD §FR-B.01) ----------

export const ChannelSchema = z.enum(['sms', 'whatsapp', 'email']);
export type Channel = z.infer<typeof ChannelSchema>;

export const OtpStartSchema = z
  .object({
    phone: z.string().min(6).max(20).optional(),
    email: z.string().email().optional(),
    channel: ChannelSchema.optional(),
  })
  .refine((v) => !!(v.phone || v.email), {
    message: 'Provide phone or email',
  });
export type OtpStartInput = z.infer<typeof OtpStartSchema>;

export const OtpStartResponseSchema = z.object({
  channel: ChannelSchema,
  destination: z.string(), // masked phone/email shown back to the user
  expiresAt: z.string().datetime(),
  // present only in dev when the mock is active — clients should NOT rely on this.
  mockOtp: z.string().optional(),
});
export type OtpStartResponse = z.infer<typeof OtpStartResponseSchema>;

export const OtpVerifySchema = z
  .object({
    phone: z.string().min(6).max(20).optional(),
    email: z.string().email().optional(),
    otp: z.string().min(4).max(8),
    // Provided when registering: links a fresh user to a company.
    inviteToken: z.string().optional(),
    companyCode: z.string().min(4).max(16).optional(),
    companyName: z.string().min(2).max(120).optional(),
    name: z.string().min(2).max(80).optional(),
  })
  .refine((v) => !!(v.phone || v.email), {
    message: 'Provide the same phone or email used in /otp/start',
  });
export type OtpVerifyInput = z.infer<typeof OtpVerifySchema>;
