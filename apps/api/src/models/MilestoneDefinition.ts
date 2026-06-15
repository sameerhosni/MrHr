import { Schema, model, Types, type InferSchemaType } from 'mongoose';

const MilestoneDefinitionSchema = new Schema(
  {
    companyId: { type: Types.ObjectId, ref: 'Company', required: true, index: true },
    id: { type: String, required: true }, // Internal ID (e.g., 'first-checkin')
    section: { type: String, enum: ['Setup', 'First Check-in', 'Growth'], required: true },
    title: { type: String, required: true },
    description: { type: String, required: true },
    icon: { type: String, required: true },
    points: { type: Number, required: true, min: 0 },
    route: { type: String, default: null },
    prereqs: { type: [String], default: [] }, // List of milestone IDs that must be completed first
    autoCompleted: { type: Boolean, default: false },
    optional: { type: Boolean, default: false },
    repeatable: { type: Boolean, default: false },
    active: { type: Boolean, default: true, index: true },
    order: { type: Number, default: 0 }, // Display order
  },
  { timestamps: true },
);

// Unique index on (companyId, id) - milestone IDs must be unique per company
MilestoneDefinitionSchema.index({ companyId: 1, id: 1 }, { unique: true });
MilestoneDefinitionSchema.index({ companyId: 1, active: -1 });
MilestoneDefinitionSchema.index({ companyId: 1, section: 1, order: 1 });

export type MilestoneDefinitionDoc = InferSchemaType<typeof MilestoneDefinitionSchema>;
export const MilestoneDefinition = model('MilestoneDefinition', MilestoneDefinitionSchema);
