import { Router } from 'express';
import { z } from 'zod';
import { Shift, SHIFT_TYPES, DEFAULT_SHIFT_TEMPLATES } from '../models/Shift.js';
import { validateBody } from '../middleware/validate.js';
import { requireAuth, requireRole, type AuthedRequest } from '../middleware/auth.js';
import { recordAudit } from '../services/audit.js';

export const shiftsRouter = Router();

const TIME = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'use HH:MM');

const ShiftCreateSchema = z.object({
  name: z.string().min(2).max(60),
  type: z.enum(SHIFT_TYPES).default('custom'),
  startTime: TIME,
  endTime: TIME,
  timezone: z.string().default('Asia/Riyadh'),
  gracePeriodMinutes: z.number().int().min(0).max(60).default(0),
  crossesMidnight: z.boolean().optional(),
});

shiftsRouter.get('/', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const shifts = await Shift.find({ companyId: req.auth!.companyId, active: true }).sort('startTime');
    res.json({ shifts });
  } catch (err) {
    next(err);
  }
});

shiftsRouter.post(
  '/',
  requireAuth,
  requireRole('manager', 'admin'),
  validateBody(ShiftCreateSchema),
  async (req: AuthedRequest, res, next) => {
    try {
      const body = req.body as z.infer<typeof ShiftCreateSchema>;
      const crossesMidnight = body.crossesMidnight ?? body.endTime <= body.startTime;
      const shift = await Shift.create({
        ...body,
        crossesMidnight,
        companyId: req.auth!.companyId,
      });
      await recordAudit({
        companyId: req.auth!.companyId,
        actorId: req.auth!.sub,
        action: 'shift.created',
        targetType: 'Shift',
        targetId: String(shift._id),
        metadata: { type: shift.type, startTime: shift.startTime, endTime: shift.endTime },
        ip: req.ip,
      });
      res.status(201).json({ shift });
    } catch (err: any) {
      // surface duplicate-name (unique compound index) as 409
      if (err?.code === 11000) return next({ status: 409, message: 'A shift with this name already exists' });
      next(err);
    }
  },
);

shiftsRouter.post(
  '/seed-defaults',
  requireAuth,
  requireRole('admin'),
  async (req: AuthedRequest, res, next) => {
    try {
      const created: any[] = [];
      for (const tpl of DEFAULT_SHIFT_TEMPLATES) {
        const exists = await Shift.findOne({ companyId: req.auth!.companyId, name: tpl.name });
        if (exists) continue;
        const s = await Shift.create({ ...tpl, companyId: req.auth!.companyId });
        created.push(s);
      }
      res.json({ created: created.length });
    } catch (err) {
      next(err);
    }
  },
);
