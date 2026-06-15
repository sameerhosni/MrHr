import { Router } from 'express';
import { requireAuth, requireRole, type AuthedRequest } from '../middleware/auth.js';
import { AuditEvent } from '../models/AuditEvent.js';
import { verifyAuditChain } from '../services/audit.js';

export const auditRouter = Router();

auditRouter.get(
  '/',
  requireAuth,
  requireRole('admin'),
  async (req: AuthedRequest, res, next) => {
    try {
      const limit = Math.min(parseInt((req.query.limit as string) ?? '50', 10) || 50, 200);
      const items = await AuditEvent.find({ companyId: req.auth!.companyId })
        .sort({ seq: -1 })
        .limit(limit)
        .lean();
      res.json({ items });
    } catch (err) {
      next(err);
    }
  },
);

auditRouter.get(
  '/verify',
  requireAuth,
  requireRole('admin'),
  async (req: AuthedRequest, res, next) => {
    try {
      const result = await verifyAuditChain(req.auth!.companyId);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);
