import { Schema, model, Types, type InferSchemaType } from 'mongoose';

const UserSchema = new Schema(
  {
    companyId: { type: Types.ObjectId, ref: 'Company', required: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    // E.164 phone number — unique across the system when set, optional.
    // Used for Authentica OTP login (BRD §FR-B.01).
    phone: { type: String, trim: true, index: { unique: true, sparse: true } },
    role: { type: String, enum: ['employee', 'manager', 'admin'], default: 'employee', index: true },
    teamId: { type: Types.ObjectId, ref: 'Team', default: null, index: true },
    defaultShiftId: { type: Types.ObjectId, ref: 'Shift', default: null },
    locale: { type: String, enum: ['ar', 'en'], default: 'ar' },

    biometrics: {
      fingerprintEnrolled: { type: Boolean, default: false },
      faceEnrolled: { type: Boolean, default: false },
      voiceEnrolled: { type: Boolean, default: false },
      // BRD §FR-C.01 — biometric privacy consent (PDPL).
      // Stored on the User so we can audit + re-prompt when policy version bumps.
      privacyAcceptedVersion: { type: String, default: null },
      privacyAcceptedAt: { type: Date, default: null },
    },

    gamification: {
      balancePoints: { type: Number, default: 0 },
      totalPoints: { type: Number, default: 0 },
      streakDays: { type: Number, default: 0 },
      lastStreakDate: { type: Date, default: null },
      badge: { type: String, default: 'Starter' },
      track: { type: String, enum: ['admin', 'employee'], default: 'employee' },
      milestonesCompleted: { type: [String], default: [] },
      // attendance points earned today, resets per-day in service
      todayAttendancePoints: { type: Number, default: 0 },
      todayAttendanceDate: { type: Date, default: null },
    },

    // BRD §FR-H.01 — WhatsApp Performance Digest preferences.
    digest: {
      enabled: { type: Boolean, default: false },
      whatsappPhone: { type: String, default: null }, // E.164 destination
      frequency: { type: String, enum: ['daily', 'weekly'], default: 'daily' },
      sendTime: {
        type: String,
        default: '09:00',
        match: /^([01]\d|2[0-3]):[0-5]\d$/,
      },
      // 1=Mon..7=Sun for weekly. KSA-friendly default: Sunday (start of work week).
      weeklyDay: { type: Number, min: 1, max: 7, default: 7 },
      lastSentAt: { type: Date, default: null },
    },

    flags: {
      hasCheckedInOnce: { type: Boolean, default: false },
      hasCheckedOutOnce: { type: Boolean, default: false },
      hasAddedEmployeeOnce: { type: Boolean, default: false },
      dismissedBoostSecurityPrompt: { type: Boolean, default: false },
      streakSavesUsedThisMonth: { type: Number, default: 0 },
    },

    refreshTokens: { type: [String], default: [] },
  },
  { timestamps: true },
);

UserSchema.index({ companyId: 1, teamId: 1 });

export type UserDoc = InferSchemaType<typeof UserSchema>;
export const User = model('User', UserSchema);
