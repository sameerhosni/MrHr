import { Router } from 'express';
import { z } from 'zod';
import { validateBody } from '../middleware/validate.js';
import { requireAuth, type AuthedRequest } from '../middleware/auth.js';
import { PushDevice } from '../models/PushDevice.js';
import { recordAudit } from '../services/audit.js';
import { notFound } from '../lib/errors.js';

export const pushRouter = Router();

const RegisterSchema = z.object({
  expoPushToken: z.string().min(1).max(200),
  platform: z.enum(['ios', 'android', 'web']),
  deviceName: z.string().max(80).optional(),
  appVersion: z.string().max(20).optional(),
  locale: z.string().max(10).optional(),
});

const PrefsSchema = z.object({
  prefs: z
    .object({
      shiftReminders: z.boolean().optional(),
      milestones: z.boolean().optional(),
      approvals: z.boolean().optional(),
      teamKudos: z.boolean().optional(),
      digests: z.boolean().optional(),
      systemAlerts: z.boolean().optional(),
    })
    .partial()
    .optional(),
  quietHoursStart: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'use HH:MM')
    .nullable()
    .optional(),
  quietHoursEnd: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'use HH:MM')
    .nullable()
    .optional(),
});

/**
 * POST /api/push/register — upsert a device by (userId, expoPushToken).
 * Mobile calls this on app start once permissions are granted.
 */
pushRouter.post(
  '/register',
  requireAuth,
  validateBody(RegisterSchema),
  async (req: AuthedRequest, res, next) => {
    try {
      const body = req.body as z.infer<typeof RegisterSchema>;
      const device = await PushDevice.findOneAndUpdate(
        { userId: req.auth!.sub, expoPushToken: body.expoPushToken },
        {
          $set: {
            companyId: req.auth!.companyId,
            userId: req.auth!.sub,
            expoPushToken: body.expoPushToken,
            platform: body.platform,
            deviceName: body.deviceName ?? null,
            appVersion: body.appVersion ?? null,
            locale: body.locale ?? null,
            lastSeenAt: new Date(),
            revokedAt: null,
          },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true },
      );
      await recordAudit({
        companyId: req.auth!.companyId,
        actorId: req.auth!.sub,
        action: 'push.device.registered',
        targetType: 'PushDevice',
        targetId: String(device._id),
        metadata: { platform: body.platform },
        ip: req.ip,
      });
      res.status(201).json({ device });
    } catch (err) {
      next(err);
    }
  },
);

pushRouter.get('/devices', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const devices = await PushDevice.find({ userId: req.auth!.sub, revokedAt: null }).sort({ lastSeenAt: -1 });
    res.json({ devices });
  } catch (err) {
    next(err);
  }
});

pushRouter.put(
  '/devices/:id/prefs',
  requireAuth,
  validateBody(PrefsSchema),
  async (req: AuthedRequest, res, next) => {
    try {
      const body = req.body as z.infer<typeof PrefsSchema>;
      const device = await PushDevice.findOne({ _id: req.params.id, userId: req.auth!.sub });
      if (!device) throw notFound();
      if (body.prefs) {
        Object.assign(device.prefs ?? {}, body.prefs);
        device.markModified('prefs');
      }
      if (body.quietHoursStart !== undefined) device.quietHoursStart = body.quietHoursStart;
      if (body.quietHoursEnd !== undefined) device.quietHoursEnd = body.quietHoursEnd;
      await device.save();
      res.json({ device });
    } catch (err) {
      next(err);
    }
  },
);

pushRouter.delete('/devices/:id', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const device = await PushDevice.findOne({ _id: req.params.id, userId: req.auth!.sub });
    if (!device) throw notFound();
    device.revokedAt = new Date();
    await device.save();
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
