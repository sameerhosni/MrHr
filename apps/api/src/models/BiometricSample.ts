import { Schema, model, Types, type InferSchemaType } from 'mongoose';

/**
 * Encrypted reference sample for face or voice biometrics.
 * BRD §FR-C.03 / §FR-C.04 / §19.3 — stored separately from User so the user
 * doc stays small and so we can manage retention separately (raw samples are
 * destroyed on offboarding per PDPL).
 *
 * One sample per (userId, kind). Re-enrollment overwrites in place.
 */
const BiometricSampleSchema = new Schema(
  {
    userId: { type: Types.ObjectId, ref: 'User', required: true, index: true },
    kind: { type: String, enum: ['face', 'voice'], required: true },
    // base64-encoded ciphertext from biometricCrypto.encryptSample()
    payload: { type: String, required: true },
    bytes: { type: Number, default: 0 },
  },
  { timestamps: true },
);

BiometricSampleSchema.index({ userId: 1, kind: 1 }, { unique: true });

export type BiometricSampleDoc = InferSchemaType<typeof BiometricSampleSchema>;
export const BiometricSample = model('BiometricSample', BiometricSampleSchema);
