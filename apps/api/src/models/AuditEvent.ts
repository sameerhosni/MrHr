import { Schema, model, Types, type InferSchemaType } from 'mongoose';

const AuditEventSchema = new Schema(
  {
    companyId: { type: Types.ObjectId, ref: 'Company', required: true, index: true },
    actorId: { type: Types.ObjectId, ref: 'User', default: null, index: true },
    action: { type: String, required: true, index: true },
    targetType: { type: String, default: null },
    targetId: { type: Types.ObjectId, default: null },
    metadata: { type: Schema.Types.Mixed, default: {} },
    ip: { type: String, default: null },
    deviceId: { type: String, default: null },
    at: { type: Date, required: true, index: true },

    // Tamper-evident chain (BRD §19.4)
    seq: { type: Number, required: true, index: true },
    prevHash: { type: String, default: null },
    hash: { type: String, required: true, index: true },
  },
  { timestamps: true },
);

AuditEventSchema.index({ companyId: 1, seq: 1 }, { unique: true });

export type AuditEventDoc = InferSchemaType<typeof AuditEventSchema>;
export const AuditEvent = model('AuditEvent', AuditEventSchema);
