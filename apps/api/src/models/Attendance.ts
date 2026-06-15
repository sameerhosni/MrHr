import { Schema, model, Types, type InferSchemaType } from 'mongoose';

const AttendanceSchema = new Schema(
  {
    companyId: { type: Types.ObjectId, ref: 'Company', required: true, index: true },
    userId: { type: Types.ObjectId, ref: 'User', required: true, index: true },
    // The initial attendance check-in can occur before any shift is assigned.
    shiftId: { type: Types.ObjectId, ref: 'Shift', default: null },

    checkInAt: { type: Date, required: true },
    checkInLocation: { latitude: Number, longitude: Number },
    checkInBiometric: { type: Boolean, default: false },

    checkOutAt: { type: Date, default: null },
    checkOutLocation: { latitude: Number, longitude: Number },
    durationMinutes: { type: Number, default: null },
    onTime: { type: Boolean, default: null },

    pointsEarned: { type: Number, default: 0 },
    flagged: { type: Boolean, default: false },
    flagReason: { type: String, default: null },
    // BRD §FR-F.03 — set when this check-in was approved despite GPS mismatch.
    remoteApproved: { type: Boolean, default: false },
    remoteApprovedRequestId: { type: Types.ObjectId, ref: 'Request', default: null },
    distanceMetres: { type: Number, default: null },

    // BRD §FR-D.08 — offline check-in queue. The mobile client generates a
    // UUID before going offline and replays the request once it reconnects;
    // the unique sparse index lets us de-duplicate without rejecting normal
    // online check-ins (which simply omit this field).
    checkInIdempotencyKey: { type: String, index: { unique: true, sparse: true } },
    checkOutIdempotencyKey: { type: String, index: { unique: true, sparse: true } },
    syncedFromOffline: { type: Boolean, default: false },
  },
  { timestamps: true },
);

AttendanceSchema.index({ companyId: 1, userId: 1, checkInAt: -1 });

export type AttendanceDoc = InferSchemaType<typeof AttendanceSchema>;
export const Attendance = model('Attendance', AttendanceSchema);
