import { Router } from 'express';
import { z } from 'zod';
import { Types } from 'mongoose';
import { validateBody } from '../middleware/validate.js';
import { requireAuth, type AuthedRequest } from '../middleware/auth.js';
import { User } from '../models/User.js';
import { Attendance } from '../models/Attendance.js';
import { Notification } from '../models/Notification.js';
import { normalizePhone } from '../lib/authentica.js';
import { enqueueNotification } from '../services/notifications.js';
import { recordAudit } from '../services/audit.js';
import { notFound } from '../lib/errors.js';

export const digestRouter = Router();

/**
 * BRD §FR-H.01 — WhatsApp Performance Digest configuration.
 * Per-user (managers + admins): toggle, channel destination, frequency, send time.
 * Real send is via WhatsApp Business API in a future batch — for now a scheduled
 * Cron drain reads `User.digest` and enqueues into the existing notification mock.
 */

const PrefsSchema = z.object({
  enabled: z.boolean().optional(),
  whatsappPhone: z.string().optional().nullable(),
  frequency: z.enum(['daily', 'weekly']).optional(),
  sendTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'use HH:MM').optional(),
  weeklyDay: z.number().int().min(1).max(7).optional(),
});

digestRouter.get('/config', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const user = await User.findById(req.auth!.sub).select({ digest: 1 }).lean();
    if (!user) throw notFound();
    res.json({ config: (user as any).digest ?? {} });
  } catch (err) {
    next(err);
  }
});

digestRouter.put(
  '/config',
  requireAuth,
  validateBody(PrefsSchema),
  async (req: AuthedRequest, res, next) => {
    try {
      const body = req.body as z.infer<typeof PrefsSchema>;
      const user = await User.findById(req.auth!.sub);
      if (!user) throw notFound();

      const d = (user as any).digest ?? {};
      if (body.enabled !== undefined) d.enabled = body.enabled;
      if (body.frequency) d.frequency = body.frequency;
      if (body.sendTime) d.sendTime = body.sendTime;
      if (body.weeklyDay) d.weeklyDay = body.weeklyDay;
      if (body.whatsappPhone === null) {
        d.whatsappPhone = null;
      } else if (body.whatsappPhone) {
        d.whatsappPhone = normalizePhone(body.whatsappPhone);
      }
      // Sanity guard: enabling without a destination phone makes no sense.
      if (d.enabled && !d.whatsappPhone) {
        d.enabled = false;
      }

      (user as any).digest = d;
      user.markModified('digest');
      await user.save();

      await recordAudit({
        companyId: req.auth!.companyId,
        actorId: req.auth!.sub,
        action: 'digest.config_updated',
        targetType: 'User',
        targetId: req.auth!.sub,
        metadata: { ...d, lastSentAt: undefined }, // never log timestamps as metadata noise
        ip: req.ip,
      });
      res.json({ config: d });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * POST /api/digest/preview — composes a sample digest for the requester's
 * company using yesterday's attendance, returns AR + EN bodies + dispatch
 * status (mocked when no live BSP). Audit-logged.
 */
const PreviewSchema = z.object({ send: z.boolean().optional() });

digestRouter.post(
  '/preview',
  requireAuth,
  validateBody(PreviewSchema),
  async (req: AuthedRequest, res, next) => {
    try {
      const { send } = req.body as z.infer<typeof PreviewSchema>;
      const user = await User.findById(req.auth!.sub);
      if (!user) throw notFound();
      const companyId = new Types.ObjectId(req.auth!.companyId);

      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      yesterday.setHours(0, 0, 0, 0);
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const [employeeCount, onTime, late, absent, flagged] = await Promise.all([
        User.countDocuments({ companyId, role: { $ne: 'admin' } }),
        Attendance.countDocuments({ companyId, checkInAt: { $gte: yesterday, $lt: today }, onTime: true }),
        Attendance.countDocuments({ companyId, checkInAt: { $gte: yesterday, $lt: today }, onTime: false }),
        Math.max(0, 0), // absent count is computed against rosters; see Phase-2 attribution
        Attendance.countDocuments({ companyId, checkInAt: { $gte: yesterday, $lt: today }, flagged: true }),
      ]);

      const en = `Good morning ${user.name?.split(' ')[0] ?? ''} 👋\n${onTime} on time, ${late} late, ${flagged} flagged.\n${employeeCount} active employees.`;
      const ar = `صباح الخير ${user.name?.split(' ')[0] ?? ''} 👋\n${onTime} في الوقت، ${late} متأخر، ${flagged} يحتاج مراجعة.\n${employeeCount} موظف فعّال.`;

      let dispatched = false;
      const phone = (user as any).digest?.whatsappPhone as string | undefined;
      if (send && phone) {
        await enqueueNotification({
          companyId: req.auth!.companyId,
          userId: req.auth!.sub,
          channel: 'whatsapp',
          subject: phone,
          body: ar, // Saudi-dialect default per BRD Pillar 1
        } as any);
        (user as any).digest.lastSentAt = new Date();
        user.markModified('digest');
        await user.save();
        dispatched = true;
      }

      await recordAudit({
        companyId: req.auth!.companyId,
        actorId: req.auth!.sub,
        action: send ? 'digest.preview_sent' : 'digest.preview_generated',
        metadata: { dispatched, phoneMasked: phone ? phone.slice(0, 4) + '••••' + phone.slice(-3) : null },
        ip: req.ip,
      });

      res.json({
        bodies: { en, ar },
        stats: { employeeCount, onTime, late, flagged },
        dispatched,
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * GET /api/digest/recent — last N WhatsApp digest notifications for the user
 * (the BRD's "Recent summaries archive" with delivery status).
 */
digestRouter.get('/recent', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const items = await Notification.find({
      companyId: req.auth!.companyId,
      userId: req.auth!.sub,
      channel: 'whatsapp',
    })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();
    res.json({ items });
  } catch (err) {
    next(err);
  }
});
