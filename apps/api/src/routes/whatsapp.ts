import { Router } from 'express';
import { z } from 'zod';
import { validateBody } from '../middleware/validate.js';
import { requireAuth, requireRole, type AuthedRequest } from '../middleware/auth.js';
import { enqueueNotification } from '../services/notifications.js';

export const whatsappRouter = Router();

const SendSchema = z.object({
  to: z.array(z.string().min(1)).min(1),
  message: z.string().min(1).max(2000),
});

whatsappRouter.post(
  '/send',
  requireAuth,
  requireRole('manager', 'admin'),
  validateBody(SendSchema),
  async (req: AuthedRequest, res, next) => {
    try {
      const { to, message } = req.body as any;
      const queued = await Promise.all(
        to.map((recipient: string) =>
          enqueueNotification({
            companyId: req.auth!.companyId,
            channel: 'whatsapp',
            subject: recipient,
            body: message,
          }),
        ),
      );
      res.status(202).json({ queued: queued.length });
    } catch (err) {
      next(err);
    }
  },
);
