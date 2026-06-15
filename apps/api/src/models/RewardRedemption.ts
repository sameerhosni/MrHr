import { Schema, model, Types, type InferSchemaType } from 'mongoose';

const RewardRedemptionSchema = new Schema(
  {
    companyId: { type: Types.ObjectId, ref: 'Company', required: true, index: true },
    userId: { type: Types.ObjectId, ref: 'User', required: true, index: true },
    rewardId: { type: String, required: true, trim: true },
    rewardTitle: { type: String, required: true, trim: true },
    pointsCost: { type: Number, required: true, min: 0 },
    email: { type: String, required: true, trim: true, lowercase: true },
    status: {
      type: String,
      enum: ['pending', 'fulfilled', 'rejected'],
      default: 'pending',
      index: true,
    },
  },
  { timestamps: true },
);

RewardRedemptionSchema.index({ companyId: 1, createdAt: -1 });
RewardRedemptionSchema.index({ userId: 1, createdAt: -1 });

export type RewardRedemptionDoc = InferSchemaType<typeof RewardRedemptionSchema>;
export const RewardRedemption = model('RewardRedemption', RewardRedemptionSchema);
