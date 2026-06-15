import { Schema, model, Types, type InferSchemaType } from 'mongoose';

const PointsLedgerSchema = new Schema(
  {
    companyId: { type: Types.ObjectId, ref: 'Company', required: true, index: true },
    userId: { type: Types.ObjectId, ref: 'User', required: true, index: true },
    eventType: { type: String, required: true },
    delta: { type: Number, required: true },
    balanceAfter: { type: Number, required: true },
    totalAfter: { type: Number, required: true },
    relatedEntity: { type: String, default: null },
    at: { type: Date, default: () => new Date(), index: true },
  },
  { timestamps: true },
);

PointsLedgerSchema.index({ companyId: 1, userId: 1, at: -1 });
PointsLedgerSchema.index({ companyId: 1, at: -1 });

export type PointsLedgerDoc = InferSchemaType<typeof PointsLedgerSchema>;
export const PointsLedger = model('PointsLedger', PointsLedgerSchema);
