import { Schema, model, Types, type InferSchemaType } from 'mongoose';
import { SHIFT_TYPES } from './Shift.js';

const ScheduledShiftSchema = new Schema(
  {
    companyId: { type: Types.ObjectId, ref: 'Company', required: true, index: true },
    userId: { type: Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true },
    type: { type: String, enum: SHIFT_TYPES, default: 'custom' },
    date: { type: String, required: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    notes: { type: String, trim: true, default: null },
    status: { type: String, enum: ['scheduled', 'cancelled', 'completed'], default: 'scheduled', index: true },
  },
  { timestamps: true },
);

ScheduledShiftSchema.index({ companyId: 1, userId: 1, date: 1, startTime: 1 });
ScheduledShiftSchema.index({ userId: 1, status: 1, date: 1 });

export type ScheduledShiftDoc = InferSchemaType<typeof ScheduledShiftSchema>;
export const ScheduledShift = model('ScheduledShift', ScheduledShiftSchema);
