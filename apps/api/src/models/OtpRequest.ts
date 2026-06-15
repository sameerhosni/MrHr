import { Schema, model, type InferSchemaType } from 'mongoose';

/**
 * Tracks every OTP send attempt for rate limiting + audit.
 * Authentica is the source of truth for whether the OTP itself is valid;
 * we just remember enough to enforce abuse limits and link a verified OTP
 * back to a (phone|email, channel) tuple.
 */
const OtpRequestSchema = new Schema(
  {
    // E.164 phone OR email (one is set, the other null).
    phone: { type: String, default: null, index: true },
    email: { type: String, default: null, lowercase: true, trim: true, index: true },
    channel: { type: String, enum: ['sms', 'whatsapp', 'email'], required: true },
    ip: { type: String, default: null },
    userAgent: { type: String, default: null },
    expiresAt: { type: Date, required: true, index: true },
    verifiedAt: { type: Date, default: null },
    failedAttempts: { type: Number, default: 0 },
  },
  { timestamps: true },
);

OtpRequestSchema.index({ phone: 1, createdAt: -1 });
OtpRequestSchema.index({ email: 1, createdAt: -1 });

export type OtpRequestDoc = InferSchemaType<typeof OtpRequestSchema>;
export const OtpRequest = model('OtpRequest', OtpRequestSchema);
