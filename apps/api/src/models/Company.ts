import { Schema, model, type InferSchemaType } from 'mongoose';
import { randomBytes } from 'node:crypto';

function generateCompanyCode() {
  // 6-char uppercase alphanumeric e.g. "AL7X2D"
  return randomBytes(4).toString('base64url').slice(0, 6).toUpperCase().replace(/[^A-Z0-9]/g, 'X');
}

const CompanySchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, unique: true, required: true, default: generateCompanyCode, index: true },
    timezone: { type: String, default: 'Asia/Riyadh' },
    workWeek: {
      // 0 = Sunday, 1 = Monday, ... 6 = Saturday. KSA default Sun..Thu.
      type: [Number],
      default: [0, 1, 2, 3, 4],
      validate: (arr: number[]) => arr.every((d) => d >= 0 && d <= 6),
    },
    location: {
      label: String,
      latitude: Number,
      longitude: Number,
      radiusMeters: { type: Number, default: 150 },
    },
    approvedLocations: [{
      label: String,
      latitude: Number,
      longitude: Number,
      radiusMeters: { type: Number, default: 150 },
      createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
      createdAt: { type: Date, default: Date.now },
    }],
    settings: {
      allowRemoteCheckIn: { type: Boolean, default: false },
      requireBiometric: { type: Boolean, default: false },
      earlyCheckoutThresholdMinutes: { type: Number, default: 30 },
      defaultLocale: { type: String, enum: ['ar', 'en'], default: 'ar' },
    },
  },
  { timestamps: true },
);

export type CompanyDoc = InferSchemaType<typeof CompanySchema>;
export const Company = model('Company', CompanySchema);
