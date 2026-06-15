import { Schema, model, Types, type InferSchemaType } from 'mongoose';

const TeamSchema = new Schema(
  {
    companyId: { type: Types.ObjectId, ref: 'Company', required: true, index: true },
    name: { type: String, required: true, trim: true }, // Arabic primary name
    nameEn: { type: String, trim: true }, // Optional English name
    description: { type: String, trim: true, default: '' },
    managerId: { type: Types.ObjectId, ref: 'User', default: null }, // Team manager
    color: { type: String, default: '#3B82F6' }, // Visual identification (hex)
    order: { type: Number, default: 0 }, // Display order
    active: { type: Boolean, default: true, index: true }, // Can be archived
  },
  { timestamps: true },
);

TeamSchema.index({ companyId: 1, active: -1 });
TeamSchema.index({ companyId: 1, order: 1 });
TeamSchema.index({ managerId: 1 });

export type TeamDoc = InferSchemaType<typeof TeamSchema>;
export const Team = model('Team', TeamSchema);
