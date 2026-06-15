import { Schema, model, Types, type InferSchemaType } from 'mongoose';

const UserMilestoneSchema = new Schema(
  {
    userId: { type: Types.ObjectId, ref: 'User', required: true, index: true },
    companyId: { type: Types.ObjectId, ref: 'Company', required: true, index: true },
    milestoneId: { type: String, required: true, index: true },
    milestoneDefinitionId: { type: Types.ObjectId, ref: 'MilestoneDefinition', required: true },
    completedAt: { type: Date, required: true, default: Date.now },
    pointsEarned: { type: Number, required: true },
    repeatCount: { type: Number, default: 1 }, // For repeatable milestones
  },
  { timestamps: true },
);

// Ensure a user can only complete each unique milestone instance once
UserMilestoneSchema.index({ userId: 1, milestoneId: 1 }, { unique: true });
UserMilestoneSchema.index({ companyId: 1, userId: 1 });
UserMilestoneSchema.index({ companyId: 1, userId: 1, completedAt: -1 });

export type UserMilestoneDoc = InferSchemaType<typeof UserMilestoneSchema>;
export const UserMilestone = model('UserMilestone', UserMilestoneSchema);
