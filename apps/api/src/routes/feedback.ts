import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, type AuthedRequest } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { badRequest } from '../lib/errors.js';
import { MilestoneFeedback } from '../models/MilestoneFeedback.js';

export const feedbackRouter = Router();

const MilestoneFeedbackSchema = z
  .object({
    milestoneId: z.string().min(1),
    prompt: z.string().min(1).max(200),
    rating: z.number().int().min(1).max(5).optional(),
    quickFeedback: z.string().trim().min(1).max(120).optional(),
    skipped: z.boolean().optional(),
  })
  .refine((value) => value.skipped || value.rating || value.quickFeedback, {
    message: 'rating, quickFeedback, or skipped is required',
  });

feedbackRouter.post(
  '/milestone',
  requireAuth,
  validateBody(MilestoneFeedbackSchema),
  async (req: AuthedRequest, res, next) => {
    try {
      const body = req.body as z.infer<typeof MilestoneFeedbackSchema>;

      if (body.skipped && (body.rating || body.quickFeedback)) {
        throw badRequest('Skipped feedback cannot include rating or quickFeedback');
      }

      const feedback = await MilestoneFeedback.create({
        companyId: req.auth!.companyId,
        userId: req.auth!.sub,
        milestoneId: body.milestoneId,
        prompt: body.prompt,
        rating: body.rating ?? null,
        quickFeedback: body.quickFeedback ?? null,
        skipped: body.skipped ?? false,
      });

      res.status(201).json({ feedback });
    } catch (err) {
      next(err);
    }
  },
);
