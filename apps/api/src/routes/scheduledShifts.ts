import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, type AuthedRequest } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { ScheduledShift } from '../models/ScheduledShift.js';
import { SHIFT_TYPES } from '../models/Shift.js';
import { recordAudit } from '../services/audit.js';

export const scheduledShiftsRouter = Router();

const TIME = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'use HH:MM');
const DATE = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'use YYYY-MM-DD');

const ScheduledShiftCreateSchema = z.object({
  name: z.string().trim().min(2).max(60),
  type: z.enum(SHIFT_TYPES).default('custom'),
  date: DATE,
  startTime: TIME,
  endTime: TIME,
  notes: z.string().trim().max(500).optional(),
});

scheduledShiftsRouter.get('/me', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const shifts = await ScheduledShift.find({
      companyId: req.auth!.companyId,
      userId: req.auth!.sub,
      status: 'scheduled',
    }).sort({ date: 1, startTime: 1 });

    res.json({ shifts });
  } catch (err) {
    next(err);
  }
});

scheduledShiftsRouter.post(
  '/',
  requireAuth,
  validateBody(ScheduledShiftCreateSchema),
  async (req: AuthedRequest, res, next) => {
    try {
      const body = req.body as z.infer<typeof ScheduledShiftCreateSchema>;
      const shift = await ScheduledShift.create({
        companyId: req.auth!.companyId,
        userId: req.auth!.sub,
        name: body.name,
        type: body.type,
        date: body.date,
        startTime: body.startTime,
        endTime: body.endTime,
        notes: body.notes ?? null,
      });

      await recordAudit({
        companyId: req.auth!.companyId,
        actorId: req.auth!.sub,
        action: 'scheduled_shift.created',
        targetType: 'ScheduledShift',
        targetId: String(shift._id),
        metadata: {
          name: shift.name,
          type: shift.type,
          date: shift.date,
          startTime: shift.startTime,
          endTime: shift.endTime,
          hasNotes: Boolean(shift.notes),
        },
        ip: req.ip,
      });

      res.status(201).json({ shift });
    } catch (err) {
      next(err);
    }
  },
);
