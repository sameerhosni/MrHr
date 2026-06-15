import { Schema, model, Types, type InferSchemaType } from 'mongoose';

const RequestSchema = new Schema(
  {
    companyId: { type: Types.ObjectId, ref: 'Company', required: true, index: true },
    userId: { type: Types.ObjectId, ref: 'User', required: true, index: true },
    type: {
      type: String,
      enum: ['leave', 'swap', 'absence', 'early_release', 'contact', 'gps_mismatch'],
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'resolved'],
      default: 'pending',
      index: true,
    },
    payload: { type: Schema.Types.Mixed, default: {} },
    decidedBy: { type: Types.ObjectId, ref: 'User', default: null },
    decidedAt: { type: Date, default: null },
    decisionNote: { type: String, default: null },
  },
  { timestamps: true },
);

export type RequestDoc = InferSchemaType<typeof RequestSchema>;
export const RequestModel = model('Request', RequestSchema);
