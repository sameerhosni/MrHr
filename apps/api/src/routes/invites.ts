import { Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { validateBody } from '../middleware/validate.js';
import { requireAuth, type AuthedRequest } from '../middleware/auth.js';
import { Invite } from '../models/Invite.js';
import { User } from '../models/User.js';
import { Shift } from '../models/Shift.js';
import { recordAudit } from '../services/audit.js';
import { normalizePhone } from '../lib/authentica.js';
import { sendInviteEmail } from '../services/inviteDelivery.js';
import { awardMilestone } from '../services/gamification.js';

export const invitesRouter = Router();

const BULK_MAX = 200;
// Loose shape only — we validate per-row in the handler so the batch is not
// rejected wholesale when one row is malformed (BRD §FR-F.01).
const BulkRow = z
  .object({
    email: z.string().optional(),
    phone: z.string().optional(),
    fullName: z.string().optional(),
    role: z.string().optional(),
    department: z.string().optional(),
    shiftTime: z.string().optional(),
    shiftStartTime: z.string().optional(),
    shiftEndTime: z.string().optional(),
    shiftId: z.string().optional(),
    scheduledFor: z.string().optional(),
  })
  .passthrough();

const BulkSchema = z.object({
  rows: z.array(BulkRow).min(1).max(BULK_MAX),
});

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const CreateSchema = z
  .object({
    email: z.string().email().optional(),
    phone: z.string().min(6).max(20).optional(),
    fullName: z.string().optional(),
    role: z.enum(['employee', 'manager']).default('employee'),
    department: z.string().optional(),
    shiftId: z.string().optional(),
    scheduledFor: z.string().datetime().optional(),
  })
  .refine((v) => !!(v.email || v.phone), { message: 'email or phone is required' });

invitesRouter.post(
  '/',
  requireAuth,
  validateBody(CreateSchema),
  async (req: AuthedRequest, res, next) => {
    try {
      let shiftId = req.body.shiftId ? new Types.ObjectId(req.body.shiftId) : null;
      if (shiftId) {
        const shiftExists = await Shift.findOne({ _id: shiftId, companyId: req.auth!.companyId, active: true });
        if (!shiftExists) shiftId = null;
      }
      const invite = await Invite.create({
        ...req.body,
        shiftId,
        email: req.body.email ? req.body.email.toLowerCase() : undefined,
        phone: req.body.phone ? normalizePhone(req.body.phone) : undefined,
        scheduledFor: req.body.scheduledFor ? new Date(req.body.scheduledFor) : null,
        companyId: req.auth!.companyId,
        invitedBy: req.auth!.sub,
      });

      let emailDeliveryError: string | null = null;
      if (!req.body.scheduledFor && invite.email) {
        try {
          await sendInviteEmail(invite);
        } catch (err: any) {
          emailDeliveryError = err?.message ?? 'Invite email delivery failed';
        }
      }

      await recordAudit({
        companyId: req.auth!.companyId,
        actorId: req.auth!.sub,
        action: 'invite.created',
        targetType: 'Invite',
        targetId: String(invite._id),
        metadata: { email: invite.email, phone: invite.phone, role: invite.role, scheduledFor: invite.scheduledFor },
        ip: req.ip,
      });
      const milestone = await awardMilestone(req.auth!.sub, 'add_team_members').catch(() => null);
      res.status(201).json({ invite, milestone, emailDeliveryError });
    } catch (err) {
      next(err);
    }
  },
);

invitesRouter.get(
  '/',
  requireAuth,
  async (req: AuthedRequest, res, next) => {
    try {
      const invites = await Invite.find({ companyId: req.auth!.companyId }).sort({ createdAt: -1 });
      res.json({ invites });
    } catch (err) {
      next(err);
    }
  },
);

invitesRouter.get(
  '/template.csv',
  requireAuth,
  (_req, res) => {
    const csv =
      'fullName,email,phone,role,department,shiftStartTime,shiftEndTime,scheduledFor\n' +
      'Ahmed Al-Saeed,ahmed@example.com,,employee,Sales,09:00,17:00,\n' +
      'Faisal Khan,faisal@example.com,+966500000000,employee,Warehouse,22:00,06:00,2026-05-01T09:00:00Z\n';
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="availo-invites-template.csv"');
    res.send(csv);
  },
);

/** GET /api/invites/:token  — get invite details by token (public, no auth required) */
invitesRouter.get('/:token', async (req, res, next) => {
  try {
    const { token } = req.params;
    const invite = await Invite.findOne({ token, acceptedAt: null }).lean();

    if (!invite) {
      return res.status(404).json({ error: 'Invalid or expired invite' });
    }

    // Also get company info
    const { Company } = await import('../models/Company.js');
    const company = await Company.findById(invite.companyId).select('name timezone').lean();

    // Get inviter name
    const inviter = await User.findById(invite.invitedBy).select('name').lean();

    res.json({
      invite: {
        email: invite.email,
        role: invite.role,
      },
      company: company ? {
        name: company.name,
        timezone: company.timezone,
      } : null,
      inviter: inviter ? {
        name: inviter.name,
      } : null,
    });
  } catch (err) {
    next(err);
  }
});

/** POST /api/invites/bulk  — accepts up to 200 rows, returns per-row result (BRD §FR-F.01) */
invitesRouter.post(
  '/bulk',
  requireAuth,
  validateBody(BulkSchema),
  async (req: AuthedRequest, res, next) => {
    try {
      const { rows } = req.body as z.infer<typeof BulkSchema>;
      const results: Array<{
        index: number;
        ok: boolean;
        inviteId?: string;
        token?: string;
        warning?: string;
        error?: string;
      }> = [];

      // Pre-load existing emails to detect duplicates without N+1 lookups.
      const emails = rows.map((r) => r.email?.toLowerCase()).filter(Boolean) as string[];
      const phones = rows.map((r) => (r.phone ? normalizePhone(r.phone) : null)).filter(Boolean) as string[];
      const [existingUsers, existingInvites] = await Promise.all([
        User.find({ $or: [{ email: { $in: emails } }, { phone: { $in: phones } }] }).select({ email: 1, phone: 1 }).lean(),
        Invite.find({
          companyId: req.auth!.companyId,
          acceptedAt: null,
          $or: [{ email: { $in: emails } }, { phone: { $in: phones } }],
        })
          .select({ email: 1, phone: 1 })
          .lean(),
      ]);
      const existingEmailSet = new Set([
        ...existingUsers.map((u: any) => u.email),
        ...existingInvites.map((i: any) => i.email),
      ]);
      const existingPhoneSet = new Set([
        ...existingUsers.map((u: any) => u.phone).filter(Boolean),
        ...existingInvites.map((i: any) => i.phone).filter(Boolean),
      ]);

      for (let i = 0; i < rows.length; i++) {
        const row = rows[i]!;
        try {
          const email = row.email?.toLowerCase();
          const phone = row.phone ? normalizePhone(row.phone) : null;
          if (!email && !phone) {
            results.push({ index: i, ok: false, error: 'email or phone is required' });
            continue;
          }
          if (email && !EMAIL_RE.test(email)) {
            results.push({ index: i, ok: false, error: 'invalid email format' });
            continue;
          }
          const role: 'employee' | 'manager' = row.role === 'manager' ? 'manager' : 'employee';
          let rowShiftId = row.shiftId ? new Types.ObjectId(row.shiftId) : null;
          if (rowShiftId) {
            const shiftExists = await Shift.findOne({ _id: rowShiftId, companyId: req.auth!.companyId, active: true });
            if (!shiftExists) rowShiftId = null;
          }
          if ((email && existingEmailSet.has(email)) || (phone && existingPhoneSet.has(phone))) {
            results.push({ index: i, ok: false, error: 'duplicate (user or pending invite already exists)' });
            continue;
          }
          const scheduledFor = row.scheduledFor ? new Date(row.scheduledFor) : null;
          if (row.scheduledFor && Number.isNaN(scheduledFor!.getTime())) {
            results.push({ index: i, ok: false, error: 'invalid scheduledFor date (expected ISO 8601)' });
            continue;
          }
          const invite = await Invite.create({
            email,
            phone,
            fullName: row.fullName?.trim() || undefined,
            department: row.department?.trim() || undefined,
            role,
            scheduledFor,
            shiftId: rowShiftId,
            companyId: req.auth!.companyId,
            invitedBy: req.auth!.sub,
          });
          let warning: string | undefined;
          if (!row.scheduledFor && invite.email) {
            try {
              await sendInviteEmail(invite);
            } catch (e: any) {
              warning = e?.message ?? 'Invite email delivery failed';
            }
          }
          if (email) existingEmailSet.add(email);
          if (phone) existingPhoneSet.add(phone);
          results.push({ index: i, ok: true, inviteId: String(invite._id), token: invite.token, warning });
        } catch (e: any) {
          results.push({ index: i, ok: false, error: e?.message ?? 'unknown error' });
        }
      }

      const created = results.filter((r) => r.ok).length;
      await recordAudit({
        companyId: req.auth!.companyId,
        actorId: req.auth!.sub,
        action: 'invite.bulk',
        metadata: { submitted: rows.length, created, failed: rows.length - created },
        ip: req.ip,
      });

      const milestone = created > 0
        ? await awardMilestone(req.auth!.sub, 'add_team_members').catch(() => null)
        : null;

      res.status(207).json({ submitted: rows.length, created, results, milestone });
    } catch (err) {
      next(err);
    }
  },
);
