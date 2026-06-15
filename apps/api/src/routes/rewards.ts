import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, type AuthedRequest } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { badRequest } from '../lib/errors.js';
import { RewardRedemption } from '../models/RewardRedemption.js';
import { User } from '../models/User.js';
import { recordAudit } from '../services/audit.js';

export const rewardsRouter = Router();

const REWARDS = [
  { id: 'coffee-voucher', title: 'Coffee Voucher', pointsCost: 100 },
  { id: 'lunch-voucher', title: 'Lunch Voucher', pointsCost: 250 },
  { id: 'gift-card', title: 'Gift Card', pointsCost: 500 },
] as const;

const RewardRedemptionSchema = z.object({
  rewardId: z.string().min(1).max(80),
  email: z.string().email().max(160),
});

rewardsRouter.get('/catalog', requireAuth, async (_req, res) => {
  res.json({ rewards: REWARDS });
});

rewardsRouter.post(
  '/redemptions',
  requireAuth,
  validateBody(RewardRedemptionSchema),
  async (req: AuthedRequest, res, next) => {
    try {
      const body = req.body as z.infer<typeof RewardRedemptionSchema>;
      const reward = REWARDS.find((item) => item.id === body.rewardId);
      if (!reward) throw badRequest('Invalid reward');

      const user = await User.findById(req.auth!.sub).select({ gamification: 1 });
      const balance = user?.gamification?.balancePoints ?? user?.gamification?.totalPoints ?? 0;
      if (balance < reward.pointsCost) {
        throw badRequest('Not enough points for this reward');
      }
      if (!user?.gamification) throw badRequest('Unable to read points balance');

      user.gamification.balancePoints = balance - reward.pointsCost;
      await user.save();

      const redemption = await RewardRedemption.create({
        companyId: req.auth!.companyId,
        userId: req.auth!.sub,
        rewardId: reward.id,
        rewardTitle: reward.title,
        pointsCost: reward.pointsCost,
        email: body.email,
      });

      await recordAudit({
        companyId: req.auth!.companyId,
        actorId: req.auth!.sub,
        action: 'reward.redemption_requested',
        targetType: 'RewardRedemption',
        targetId: String(redemption._id),
        metadata: {
          rewardId: reward.id,
          rewardTitle: reward.title,
          pointsCost: reward.pointsCost,
          balanceAfter: user.gamification.balancePoints,
          email: body.email,
        },
        ip: req.ip,
      });

      res.status(201).json({ redemption, balancePoints: user.gamification.balancePoints });
    } catch (err) {
      next(err);
    }
  },
);
