import { Router } from 'express';
import { z } from 'zod';
import { Types } from 'mongoose';
import {
  LeaveRequestSchema,
  SwapRequestSchema,
  AbsenceReportSchema,
  EarlyReleaseSchema,
} from '@availo/shared';
import { validateBody } from '../middleware/validate.js';
import { requireAuth, requireRole, type AuthedRequest } from '../middleware/auth.js';
import { RequestModel } from '../models/Request.js';
import { User } from '../models/User.js';
import { emitToCompany } from '../realtime/io.js';
import { recordAudit } from '../services/audit.js';
import { enqueueNotification, notifyCompanyManagers } from '../services/notifications.js';
import { badRequest, forbidden, notFound } from '../lib/errors.js';
import { resolveAccessibleTeamIds } from '../lib/teamScope.js';

export const requestsRouter = Router();

const TYPE_LABEL: Record<string, string> = {
  leave: 'Leave request',
  swap: 'Shift-swap request',
  absence: 'Absence report',
  early_release: 'Early-release request',
  contact: 'Message',
};

function formatRequestDate(value: unknown) {
  if (typeof value !== 'string' || !value.trim()) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatRequestTime(value: unknown) {
  if (typeof value !== 'string' || !value.trim()) return null;
  const parsed = new Date(value);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  }
  return value;
}

function textValue(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

function truncate(value: string, max = 120) {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

function buildRequestSummary(type: string, payload: Record<string, unknown>) {
  const reason = truncate(textValue(payload.reason));

  if (type === 'leave') {
    const start = formatRequestDate(payload.startDate) ?? 'not set';
    const end = formatRequestDate(payload.endDate) ?? 'not set';
    const leaveType = textValue(payload.type).replace(/_/g, ' ') || 'leave';
    return [`Type: ${leaveType}`, `From: ${start}`, `To: ${end}`, reason ? `Reason: ${reason}` : null]
      .filter(Boolean)
      .join(' | ');
  }

  if (type === 'absence') {
    const date = formatRequestDate(payload.date) ?? 'not set';
    return [`Date: ${date}`, reason ? `Reason: ${reason}` : null].filter(Boolean).join(' | ');
  }

  if (type === 'swap') {
    const date = formatRequestDate(payload.attendanceDate) ?? 'not set';
    const swapWith = textValue(payload.swapWithUserId);
    return [`Shift date: ${date}`, swapWith ? `Swap with: ${swapWith}` : null, reason ? `Reason: ${reason}` : null]
      .filter(Boolean)
      .join(' | ');
  }

  if (type === 'early_release') {
    const time = formatRequestTime(payload.requestedReleaseTime) ?? 'not set';
    return [`Requested time: ${time}`, reason ? `Reason: ${reason}` : null].filter(Boolean).join(' | ');
  }

  if (type === 'contact') {
    const subject = truncate(textValue(payload.subject));
    const message = truncate(textValue(payload.message));
    return [subject ? `Subject: ${subject}` : null, message ? `Message: ${message}` : null].filter(Boolean).join(' | ');
  }

  return TYPE_LABEL[type] ?? type;
}

function createHandler(type: string, schema: any) {
  return async (req: AuthedRequest, res: any, next: any) => {
    try {
      const payload = req.body as Record<string, unknown>;
      const doc = await RequestModel.create({
        companyId: req.auth!.companyId,
        userId: req.auth!.sub,
        type,
        payload,
      });
      await recordAudit({
        companyId: req.auth!.companyId,
        actorId: req.auth!.sub,
        action: `request.${type}.created`,
        targetType: 'Request',
        targetId: String(doc._id),
        metadata: payload,
        ip: req.ip,
      });
      // Fan-out in-app notifications to admins + the user's team manager
      const requester = await User.findById(req.auth!.sub).select({ name: 1, teamId: 1 }).lean();
      const summary = buildRequestSummary(type, payload);
      await notifyCompanyManagers({
        companyId: req.auth!.companyId,
        kind: 'request_new',
        actorId: req.auth!.sub,
        subject: TYPE_LABEL[type] ?? type,
        body: `${(requester as any)?.name ?? 'Someone'} filed a ${TYPE_LABEL[type] ?? type}. ${summary}`,
        relatedType: 'Request',
        relatedId: String(doc._id),
        metadata: { type, requesterName: (requester as any)?.name, summary, payload },
        teamId: (requester as any)?.teamId ? String((requester as any).teamId) : undefined,
      });
      emitToCompany(req.auth!.companyId, 'request:new', { id: String(doc._id), type });
      res.status(201).json({ request: doc });
    } catch (err) {
      next(err);
    }
  };
}

requestsRouter.post('/leave', requireAuth, validateBody(LeaveRequestSchema), createHandler('leave', LeaveRequestSchema));
requestsRouter.post('/swap', requireAuth, validateBody(SwapRequestSchema), createHandler('swap', SwapRequestSchema));
requestsRouter.post('/absence', requireAuth, validateBody(AbsenceReportSchema), createHandler('absence', AbsenceReportSchema));
requestsRouter.post('/early-release', requireAuth, validateBody(EarlyReleaseSchema), createHandler('early_release', EarlyReleaseSchema));

const ContactSchema = z.object({
  subject: z.string().max(120).optional(),
  message: z.string().min(1).max(1000),
});
requestsRouter.post('/contact', requireAuth, validateBody(ContactSchema), createHandler('contact', ContactSchema));

requestsRouter.get('/mine', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const items = await RequestModel.find({ userId: req.auth!.sub }).sort({ createdAt: -1 }).limit(50);
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

requestsRouter.get(
  '/pending',
  requireAuth,
  requireRole('manager', 'admin'),
  async (req: AuthedRequest, res, next) => {
    try {
      const teamId = req.query.teamId as string | undefined;
      if (teamId && !Types.ObjectId.isValid(teamId)) throw badRequest('Invalid teamId');

      const filter: any = {
        companyId: req.auth!.companyId,
        status: 'pending',
        userId: { $ne: req.auth!.sub },
      };
      const accessibleTeamIds = await resolveAccessibleTeamIds(req.auth!, teamId);
      if (accessibleTeamIds) {
        const teamUserIds = await User.find({
          companyId: req.auth!.companyId,
          teamId: { $in: accessibleTeamIds },
        }).distinct('_id');
        filter.userId = { $in: teamUserIds, $ne: req.auth!.sub };
      }

      const items = await RequestModel.find(filter)
        .sort({ createdAt: -1 })
        .populate({
          path: 'userId',
          select: 'name email teamId',
          populate: { path: 'teamId', select: 'name nameEn color' },
        });
      res.json({ items, filter: teamId ?? null });
    } catch (err) {
      next(err);
    }
  },
);

const DecisionSchema = z.object({
  action: z.enum(['approve', 'reject']),
  note: z.string().max(500).optional(),
});

requestsRouter.post(
  '/:id/decide',
  requireAuth,
  requireRole('manager', 'admin'),
  validateBody(DecisionSchema),
  async (req: AuthedRequest, res, next) => {
    try {
      const doc = await RequestModel.findOne({ _id: req.params.id, companyId: req.auth!.companyId });
      if (!doc) throw notFound();
      if (String(doc.userId) === req.auth!.sub) throw forbidden('You cannot decide your own request');

      const requester = await User.findOne({ _id: doc.userId, companyId: req.auth!.companyId })
        .select('teamId')
        .populate('teamId', 'name nameEn')
        .lean();
      if (!requester) throw notFound('Request user not found');

      const requestTeam = requester.teamId as any;
      const requestTeamId = requestTeam?._id ? String(requestTeam._id) : requestTeam ? String(requestTeam) : null;
      if (req.auth!.role !== 'admin') {
        const accessibleTeamIds = await resolveAccessibleTeamIds(req.auth!);
        if (!requestTeamId || !accessibleTeamIds?.some((id) => id.equals(requestTeamId))) {
          throw forbidden('You can only decide requests for teams you manage');
        }
      }

      const { action, note } = req.body as any;
      doc.set({
        status: action === 'approve' ? 'approved' : 'rejected',
        decidedBy: req.auth!.sub,
        decidedAt: new Date(),
        decisionNote: note ?? null,
      });
      await doc.save();
      await recordAudit({
        companyId: req.auth!.companyId,
        actorId: req.auth!.sub,
        action: `request.${doc.type}.${doc.status}`,
        targetType: 'Request',
        targetId: String(doc._id),
        metadata: {
          decisionNote: note ?? null,
          actorRole: req.auth!.role,
          requestUserId: String(doc.userId),
          requestTeamId,
          requestTeamName: requestTeam?.name ?? null,
          requestTeamNameEn: requestTeam?.nameEn ?? null,
        },
        ip: req.ip,
      });
      // Notify the original requester of the outcome
      const decisionPayload = doc.payload as Record<string, unknown>;
      const decisionSummary = buildRequestSummary(doc.type, decisionPayload);
      await enqueueNotification({
        companyId: req.auth!.companyId,
        userId: String(doc.userId),
        actorId: req.auth!.sub,
        kind: 'request_decided',
        channel: 'inapp',
        subject: `${TYPE_LABEL[doc.type] ?? doc.type} ${doc.status}`,
        body: `Your ${TYPE_LABEL[doc.type] ?? doc.type} was ${doc.status}. ${decisionSummary}${note ? ` | Note: ${note}` : ''}`,
        relatedType: 'Request',
        relatedId: String(doc._id),
        metadata: {
          type: doc.type,
          status: doc.status,
          decisionNote: note ?? null,
          summary: decisionSummary,
          payload: decisionPayload,
        },
      });
      emitToCompany(req.auth!.companyId, 'request:decided', { id: String(doc._id), status: doc.status });
      emitToCompany(req.auth!.companyId, 'notification:new', {
        kind: 'request_decided',
        recipients: [String(doc.userId)],
        body: `Your ${TYPE_LABEL[doc.type] ?? doc.type} was ${doc.status}`,
        relatedType: 'Request',
        relatedId: String(doc._id),
      });
      res.json({ request: doc });
    } catch (err) {
      next(err);
    }
  },
);
