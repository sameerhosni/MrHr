import { Schema, model, Types, type InferSchemaType } from 'mongoose';

/**
 * BRD §FR-H.02 — registered push token + per-category preferences.
 * One row per device. Tokens rotate, so we always upsert by (userId, token).
 */
const PushDeviceSchema = new Schema(
  {
    companyId: { type: Types.ObjectId, ref: 'Company', required: true, index: true },
    userId: { type: Types.ObjectId, ref: 'User', required: true, index: true },
    platform: { type: String, enum: ['ios', 'android', 'web'], required: true },
    expoPushToken: { type: String, required: true },
    deviceName: { type: String, default: null },
    appVersion: { type: String, default: null },
    locale: { type: String, default: null },

    // Per-category toggles (BRD §FR-H.02). Default-on for the critical ones.
    prefs: {
      shiftReminders: { type: Boolean, default: true },
      milestones: { type: Boolean, default: true },
      approvals: { type: Boolean, default: true },
      teamKudos: { type: Boolean, default: true },
      digests: { type: Boolean, default: true },
      systemAlerts: { type: Boolean, default: true },
    },

    // Quiet hours — local 24h HH:MM. Null => use global default (22:00–06:00).
    quietHoursStart: { type: String, default: null },
    quietHoursEnd: { type: String, default: null },

    lastSeenAt: { type: Date, default: () => new Date() },
    revokedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

PushDeviceSchema.index({ userId: 1, expoPushToken: 1 }, { unique: true });

export type PushDeviceDoc = InferSchemaType<typeof PushDeviceSchema>;
export const PushDevice = model('PushDevice', PushDeviceSchema);
