import type { Request, Response, NextFunction } from 'express';
import { verifyAccessToken, type AccessPayload } from '../lib/tokens.js';
import { ensureDevAuthBypassUser, isDevAuthBypassEmail } from '../lib/devAuthBypass.js';
import { unauthorized, forbidden } from '../lib/errors.js';

export interface AuthedRequest extends Request {
  auth?: AccessPayload;
}

async function applyDevAuthBypass(req: AuthedRequest) {
  const devEmail = String(req.headers['x-dev-user-email'] ?? '').trim().toLowerCase();
  if (!isDevAuthBypassEmail(devEmail)) return false;

  const user = await ensureDevAuthBypassUser(devEmail);
  if (!user) throw unauthorized('Dev auth bypass user not found');

  req.auth = {
    sub: String(user._id),
    companyId: String(user.companyId),
    role: user.role as AccessPayload['role'],
  };
  return true;
}

export async function requireAuth(req: AuthedRequest, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  try {
    if (await applyDevAuthBypass(req)) return next();
    if (!header?.startsWith('Bearer ')) return next(unauthorized('Missing bearer token'));
    req.auth = verifyAccessToken(header.slice('Bearer '.length));
    next();
  } catch (err) {
    if (err instanceof Error && err.message === 'Dev auth bypass user not found') return next(err);
    next(unauthorized('Invalid or expired token'));
  }
}

export function requireRole(...roles: AccessPayload['role'][]) {
  return (req: AuthedRequest, _res: Response, next: NextFunction) => {
    if (!req.auth) return next(unauthorized());
    if (!roles.includes(req.auth.role)) return next(forbidden());
    next();
  };
}
