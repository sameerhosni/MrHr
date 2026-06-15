import { Router } from 'express';
import { z } from 'zod';
import { Types } from 'mongoose';
import { validateBody } from '../middleware/validate.js';
import { requireAuth, type AuthedRequest } from '../middleware/auth.js';
import { User } from '../models/User.js';
import { Attendance } from '../models/Attendance.js';
import { RequestModel } from '../models/Request.js';
import { Notification } from '../models/Notification.js';
import { recordAudit } from '../services/audit.js';
import { notFound } from '../lib/errors.js';

export const privacyRouter = Router();

/**
 * BRD §FR-J.02 + §19.3 — data subject rights.
 * GET  /api/privacy/me       — what we hold + retention table (in-app legal page)
 * GET  /api/privacy/export   — full personal-data dump (JSON; PDPL right of access)
 * POST /api/privacy/delete   — soft-delete (30-day grace per BRD §19.2)
 */

privacyRouter.get('/me', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const user = await User.findById(req.auth!.sub).lean();
    if (!user) throw notFound();
    res.json({
      dataResidency: 'GCP me-central2 (Dammam, KSA) — production target',
      providers: ['Authentica (KSA)', 'MongoDB Atlas (currently free tier; production: KSA region)'],
      retention: {
        attendance: '7 years (KSA Labour Law)',
        biometricEnrollmentFlags: 'Until offboarding + 90 days',
        rawBiometricSamples: 'Discarded immediately after enrolment',
        auditEvents: '7 years (WORM)',
        sessionTokens: '8 hours access / 30 days refresh',
      },
      rights: {
        access: 'GET /api/privacy/export',
        rectification: 'Profile edits + DELETE /api/biometrics/:kind',
        erasure: 'POST /api/privacy/delete (30-day soft-delete grace)',
        portability: 'GET /api/privacy/export (JSON)',
      },
      yourSnapshot: {
        biometrics: (user as any).biometrics ?? {},
        consents: {
          biometricPrivacyVersion: (user as any).biometrics?.privacyAcceptedVersion ?? null,
          biometricPrivacyAcceptedAt: (user as any).biometrics?.privacyAcceptedAt ?? null,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

privacyRouter.get('/export', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const userId = new Types.ObjectId(req.auth!.sub);
    const [user, attendance, requests, notifications] = await Promise.all([
      User.findById(userId).lean(),
      Attendance.find({ userId }).lean(),
      RequestModel.find({ userId }).lean(),
      Notification.find({ userId }).lean(),
    ]);
    if (!user) throw notFound();
    await recordAudit({
      companyId: req.auth!.companyId,
      actorId: req.auth!.sub,
      action: 'privacy.data_exported',
      targetType: 'User',
      targetId: req.auth!.sub,
      ip: req.ip,
    });
    const filename = `availo-data-${(user as any).email}-${new Date().toISOString().slice(0, 10)}.json`;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(
      JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          user: {
            ...user,
            passwordHash: '[redacted]',
            refreshTokens: '[redacted]',
          },
          attendance,
          requests,
          notifications,
        },
        null,
        2,
      ),
    );
  } catch (err) {
    next(err);
  }
});

const DeleteSchema = z.object({
  confirm: z.string().refine((v) => v === 'DELETE', { message: 'type DELETE to confirm' }),
});

privacyRouter.post(
  '/delete',
  requireAuth,
  validateBody(DeleteSchema),
  async (req: AuthedRequest, res, next) => {
    try {
      const user = await User.findById(req.auth!.sub);
      if (!user) throw notFound();
      // Soft delete: 30-day grace per BRD §19.2. We just blank the auth fields and
      // let an offline job hard-delete after 30 days.
      const now = new Date();
      (user as any).deletedAt = now;
      // Invalidate every active session immediately.
      user.refreshTokens = [];
      await user.save();
      await recordAudit({
        companyId: req.auth!.companyId,
        actorId: req.auth!.sub,
        action: 'privacy.account_soft_deleted',
        targetType: 'User',
        targetId: req.auth!.sub,
        metadata: { graceDays: 30 },
        ip: req.ip,
      });
      res.json({ ok: true, gracePeriodDays: 30, deletedAt: now.toISOString() });
    } catch (err) {
      next(err);
    }
  },
);
