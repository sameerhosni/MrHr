import { Schema, model, Types, type InferSchemaType } from 'mongoose';

const MilestoneFeedbackSchema = new Schema(
  {
    companyId: { type: Types.ObjectId, ref: 'Company', required: true, index: true },
    userId: { type: Types.ObjectId, ref: 'User', required: true, index: true },
    milestoneId: { type: String, required: true, index: true },
    prompt: { type: String, required: true },
    rating: { type: Number, min: 1, max: 5, default: null },
    quickFeedback: { type: String, trim: true, default: null },
    skipped: { type: Boolean, default: false },
  },
  { timestamps: true },
);

MilestoneFeedbackSchema.index({ companyId: 1, milestoneId: 1, createdAt: -1 });
MilestoneFeedbackSchema.index({ userId: 1, milestoneId: 1, createdAt: -1 });

export type MilestoneFeedbackDoc = InferSchemaType<typeof MilestoneFeedbackSchema>;
export const MilestoneFeedback = model('MilestoneFeedback', MilestoneFeedbackSchema);
