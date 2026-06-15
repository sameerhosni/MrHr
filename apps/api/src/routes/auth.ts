import { Router } from 'express';
import { RefreshSchema } from '@availo/shared';
import { validateBody } from '../middleware/validate.js';
import { User } from '../models/User.js';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../lib/tokens.js';
import { unauthorized } from '../lib/errors.js';
import type { AuthedRequest } from '../middleware/auth.js';
import { requireAuth } from '../middleware/auth.js';

export const authRouter = Router();

import { serializeAuthUser as serialize } from '../lib/serializeUser.js';

authRouter.post('/refresh', validateBody(RefreshSchema), async (req, res, next) => {
  try {
    const { refreshToken } = req.body as any;
    let decoded;
    try {
      decoded = verifyRefreshToken(refreshToken);
    } catch {
      throw unauthorized('Invalid refresh token');
    }
    const user = await User.findById(decoded.sub);
    if (!user || !user.refreshTokens.includes(refreshToken)) {
      throw unauthorized('Refresh token revoked');
    }
    const accessToken = signAccessToken({
      sub: String(user._id),
      companyId: String(user.companyId),
      role: user.role as any,
    });
    res.json({ accessToken });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const user = await User.findById(req.auth!.sub);
    if (!user) throw unauthorized();
    res.json({ user: await serialize(user) });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const { refreshToken } = req.body ?? {};
    await User.updateOne(
      { _id: req.auth!.sub },
      { $pull: { refreshTokens: refreshToken } },
    );
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
