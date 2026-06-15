import { Schema, model, Types, type InferSchemaType } from 'mongoose';

export const SHIFT_TYPES = ['morning', 'evening', 'night', 'half_day', 'custom'] as const;
export type ShiftType = (typeof SHIFT_TYPES)[number];

const ShiftSchema = new Schema(
  {
    companyId: { type: Types.ObjectId, ref: 'Company', required: true, index: true },
    name: { type: String, required: true },
    type: { type: String, enum: SHIFT_TYPES, default: 'custom' },
    startTime: { type: String, required: true }, // HH:MM 24h
    endTime: { type: String, required: true },
    timezone: { type: String, default: 'Asia/Riyadh' },
    gracePeriodMinutes: { type: Number, default: 0, min: 0, max: 60 },
    crossesMidnight: { type: Boolean, default: false },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);

ShiftSchema.index({ companyId: 1, name: 1 }, { unique: true });

export type ShiftDoc = InferSchemaType<typeof ShiftSchema>;
export const Shift = model('Shift', ShiftSchema);

/** BRD §FR-D.06: default shift templates seeded on company creation. */
export const DEFAULT_SHIFT_TEMPLATES: Array<{
  name: string;
  type: ShiftType;
  startTime: string;
  endTime: string;
  gracePeriodMinutes: number;
  crossesMidnight: boolean;
}> = [
  { name: 'Morning Shift', type: 'morning', startTime: '09:00', endTime: '17:00', gracePeriodMinutes: 0, crossesMidnight: false },
  { name: 'Evening Shift', type: 'evening', startTime: '14:00', endTime: '22:00', gracePeriodMinutes: 0, crossesMidnight: false },
  { name: 'Night Shift',   type: 'night',   startTime: '22:00', endTime: '06:00', gracePeriodMinutes: 0, crossesMidnight: true  },
];
