import { Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { requireAuth, type AuthedRequest } from '../middleware/auth.js';
import { Notification } from '../models/Notification.js';
import { RequestModel } from '../models/Request.js';
import { validateBody } from '../middleware/validate.js';
import { badRequest, notFound } from '../lib/errors.js';

export const notificationsRouter = Router();

const ListQuery = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  unreadOnly: z
    .union([z.literal('true'), z.literal('false'), z.boolean()])
    .optional()
    .transform((v) => v === true || v === 'true'),
  before: z.string().optional(), // ISO date for cursor
  kind: z.string().optional(),
});

notificationsRouter.get('/', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const parsed = ListQuery.safeParse(req.query);
    if (!parsed.success) throw badRequest('Invalid query', parsed.error.flatten());
    const { limit, unreadOnly, before, kind } = parsed.data;

    const filter: any = {
      companyId: req.auth!.companyId,
      userId: req.auth!.sub,
    };
    if (unreadOnly) filter.readAt = null;
    if (kind) filter.kind = kind;
    if (before) filter.createdAt = { $lt: new Date(before) };

    const items = await Notification.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate('actorId', 'name email')
      .lean();
    const requestIds = items
      .filter((n: any) => n.relatedType === 'Request' && n.relatedId)
      .map((n: any) => n.relatedId);
    const requests = requestIds.length
      ? await RequestModel.find({ _id: { $in: requestIds }, companyId: req.auth!.companyId })
          .select({ type: 1, payload: 1, status: 1, decisionNote: 1 })
          .lean()
      : [];
    const requestById = new Map(requests.map((r: any) => [String(r._id), r]));

    res.json({
      items: items.map((n: any) => {
        const relatedId = n.relatedId ? String(n.relatedId) : null;
        const relatedRequest = relatedId ? requestById.get(relatedId) : null;
        const metadata = relatedRequest
          ? {
              ...(n.metadata ?? {}),
              type: n.metadata?.type ?? relatedRequest.type,
              payload: n.metadata?.payload ?? relatedRequest.payload ?? {},
              status: n.metadata?.status ?? relatedRequest.status,
              decisionNote: n.metadata?.decisionNote ?? relatedRequest.decisionNote ?? null,
            }
          : n.metadata;

        return {
          id: String(n._id),
          kind: n.kind,
          channel: n.channel,
          subject: n.subject,
          body: n.body,
          relatedType: n.relatedType,
          relatedId,
          metadata,
          actor: n.actorId
            ? { id: String(n.actorId._id), name: n.actorId.name, email: n.actorId.email }
            : null,
          readAt: n.readAt,
          createdAt: n.createdAt,
        };
      }),
    });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.get('/unread-count', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const count = await Notification.countDocuments({
      companyId: req.auth!.companyId,
      userId: req.auth!.sub,
      readAt: null,
    });
    res.json({ count });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.post('/read-all', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const result = await Notification.updateMany(
      { companyId: req.auth!.companyId, userId: req.auth!.sub, readAt: null },
      { $set: { readAt: new Date() } },
    );
    res.json({ updated: result.modifiedCount });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.post('/:id/read', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const id = req.params.id ?? '';
    if (!Types.ObjectId.isValid(id)) throw badRequest('Invalid id');
    const doc = await Notification.findOneAndUpdate(
      {
        _id: id,
        companyId: req.auth!.companyId,
        userId: req.auth!.sub,
      },
      { $set: { readAt: new Date() } },
      { new: true },
    );
    if (!doc) throw notFound();
    res.json({ ok: true, readAt: doc.readAt });
  } catch (err) {
    next(err);
  }
});
