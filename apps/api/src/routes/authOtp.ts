import { Router } from 'express';
import { randomBytes } from 'node:crypto';
import { OtpStartSchema, OtpVerifySchema, badgeForTotalPoints } from '@availo/shared';
import { validateBody } from '../middleware/validate.js';
import { User } from '../models/User.js';
import { Company } from '../models/Company.js';
import { Invite } from '../models/Invite.js';
import { Shift, DEFAULT_SHIFT_TEMPLATES } from '../models/Shift.js';
import { OtpRequest } from '../models/OtpRequest.js';
import { Attendance } from '../models/Attendance.js';
import {
  AUTHENTICA_LIVE,
  AUTHENTICA_MOCK_ENABLED,
  isEmail,
  normalizePhone,
  sendOtp,
  verifyOtp,
} from '../lib/authentica.js';
import { signAccessToken, signRefreshToken } from '../lib/tokens.js';
import {
  awardAddTeamMembersIfEligible,
  awardFirstEmployeeJoinedIfEligible,
  awardMilestone,
} from '../services/gamification.js';
import { recordAudit } from '../services/audit.js';
import { badRequest, unauthorized } from '../lib/errors.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { ADMIN_JOURNEY, EMPLOYEE_JOURNEY } from '@availo/shared';

export const authOtpRouter = Router();

// GET /api/auth/otp/check-invite?email=xxx or ?phone=xxx — resolve the next onboarding path (public, no auth)
authOtpRouter.get('/check-invite', async (req, res, next) => {
  try {
    const { email, phone: rawPhone } = req.query;
    if (!email && !rawPhone) {
      return res.status(400).json({ error: 'Email or phone is required' });
    }
    const normalizedEmail = email ? String(email).trim().toLowerCase() : null;
    const phone = rawPhone ? normalizePhone(String(rawPhone)) : null;
    if (normalizedEmail && !isEmail(normalizedEmail)) {
      return res.status(400).json({ error: 'Invalid email format' });
    }

    // Check for pending invite
    const invite = await Invite.findOne({
      ...(normalizedEmail ? { email: normalizedEmail } : { phone }),
      acceptedAt: null,
    }).lean();

    // Check for existing user
    const existingUser = await User.findOne({
      ...(normalizedEmail ? { email: normalizedEmail } : { phone }),
    }).lean();

    if (existingUser) {
      return res.json({
        hasAccount: true,
        message: 'An account already exists for this email. You can sign in with OTP.',
      });
    }

    if (invite) {
      return res.json({
        hasInvite: true,
        invite: {
          email: invite.email,
          role: invite.role,
          companyName: invite.companyId,
        },
        message: 'You have a pending invitation. Enter the OTP that will be sent to your email.',
      });
    }

    // No invite or account: this identity can continue into admin company setup after OTP.
    return res.json({
      hasAccount: false,
      hasInvite: false,
      requiresCompanySetup: true,
      message: 'No invitation found. Continue to create a company workspace.',
    });
  } catch (err) {
    next(err);
  }
});

const PER_DEST_LIMIT = 5; // max sends per phone/email per hour
const PER_DEST_WINDOW_MS = 60 * 60_000;
const MIN_RESEND_GAP_MS = 60_000; // 1 send per minute per destination
const OTP_TTL_MS = 5 * 60_000; // 5 minutes

const serialize = (u: any, checkInCount: number) => {
  const b = u.biometrics ?? {};
  const g = u.gamification ?? {};
  const track = (g.track ?? (u.role === 'admin' ? 'admin' : 'employee')) as 'admin' | 'employee';
  const totalMilestones = track === 'admin' ? ADMIN_JOURNEY.length : EMPLOYEE_JOURNEY.length;

  // Build biometrics array from enrolled types
  const biometrics: string[] = [];
  if (b.fingerprintEnrolled) biometrics.push('fingerprint');
  if (b.faceEnrolled) biometrics.push('face_id');
  if (b.voiceEnrolled) biometrics.push('voice');

  return {
    id: String(u._id),
    name: u.name,
    email: u.email,
    role: u.role,
    companyId: String(u.companyId),
    hasBiometric: !!(b.fingerprintEnrolled || b.faceEnrolled || b.voiceEnrolled),
    biometrics,
    balancePoints: g.balancePoints ?? 0,
    totalPoints: g.totalPoints ?? 0,
    checkInCount,
    streakDays: g.streakDays ?? 0,
    badge: badgeForTotalPoints(g.totalPoints ?? 0),
    track,
    milestonesCompleted: g.milestonesCompleted ?? [],
    totalMilestones,
  };
};

function maskPhone(phone: string): string {
  // +9665XXXXX1234 → +966••••••1234
  if (phone.length < 6) return phone;
  return phone.slice(0, 4) + '•'.repeat(phone.length - 8) + phone.slice(-4);
}
function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return email;
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}${'•'.repeat(Math.max(1, local.length - visible.length))}@${domain}`;
}

/**
 * POST /api/auth/otp/start
 * Sends an OTP to the requested destination via Authentica.
 * Idempotent within MIN_RESEND_GAP_MS — clients can safely retry.
 */
authOtpRouter.post('/start', validateBody(OtpStartSchema), async (req, res, next) => {
  try {
    const body = req.body as { phone?: string; email?: string; channel?: 'sms' | 'whatsapp' | 'email' };
    const phone = body.phone ? normalizePhone(body.phone) : null;
    const email = body.email ? body.email.trim().toLowerCase() : null;
    if (email && !isEmail(email)) throw badRequest('Invalid email');

    const channel: 'sms' | 'whatsapp' | 'email' =
      body.channel ?? (email ? 'email' : env.AUTHENTICA_DEFAULT_CHANNEL);

    if (channel === 'email' && !email) throw badRequest('email is required when channel=email');
    if (channel !== 'email' && !phone) throw badRequest('phone is required for sms/whatsapp');
    // Rate limits
    const since = new Date(Date.now() - PER_DEST_WINDOW_MS);
    const filter = phone ? { phone, createdAt: { $gte: since } } : { email, createdAt: { $gte: since } };
    const recent = await OtpRequest.find(filter).sort({ createdAt: -1 }).lean();
    if (recent.length >= PER_DEST_LIMIT) {
      throw badRequest('Too many OTP requests for this number/email — try again in an hour');
    }
    const last = recent[0];
    if (last && Date.now() - new Date((last as any).createdAt).getTime() < MIN_RESEND_GAP_MS) {
      throw badRequest('Please wait before requesting another OTP');
    }

    await sendOtp({
      method: channel,
      phone: phone ?? undefined,
      email: email ?? undefined,
      templateId: env.AUTHENTICA_DEFAULT_TEMPLATE_ID,
    });

    const expiresAt = new Date(Date.now() + OTP_TTL_MS);
    await OtpRequest.create({
      phone: phone ?? null,
      email: email ?? null,
      channel,
      ip: req.ip,
      userAgent: req.headers['user-agent'] ?? null,
      expiresAt,
    });

    res.json({
      channel,
      destination: phone ? maskPhone(phone) : maskEmail(email!),
      expiresAt: expiresAt.toISOString(),
      ...(AUTHENTICA_MOCK_ENABLED() ? { mockOtp: env.AUTHENTICA_MOCK_OTP } : {}),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/auth/otp/verify
 * Verifies the OTP. On success:
 *  - if a user already exists for this phone/email → log them in
 *  - else if a pending invite matches → accept invite, create user, log in
 *  - else if companyCode supplied → create employee on that company, log in
 *  - else → create a new admin company workspace
 */
authOtpRouter.post('/verify', validateBody(OtpVerifySchema), async (req, res, next) => {
  try {
    const body = req.body as {
      phone?: string;
      email?: string;
      otp: string;
      inviteToken?: string;
      companyCode?: string;
      companyName?: string;
      name?: string;
    };

    const phone = body.phone ? normalizePhone(body.phone) : null;
    const email = body.email ? body.email.trim().toLowerCase() : null;
    if (email && !isEmail(email)) throw badRequest('Invalid email');

    // Locate the most recent unexpired OTP request for the destination
    const since = new Date(Date.now() - OTP_TTL_MS);
    const otpReq = await OtpRequest.findOne({
      ...(phone ? { phone } : { email }),
      verifiedAt: null,
      expiresAt: { $gte: new Date() },
      createdAt: { $gte: since },
    })
      .sort({ createdAt: -1 });

    if (!otpReq) throw badRequest('OTP not requested or expired — start over');
    if (otpReq && (otpReq.failedAttempts ?? 0) >= 5) throw unauthorized('Too many failed attempts — request a new code');

    const ok = await verifyOtp({
      phone: phone ?? undefined,
      email: email ?? undefined,
      otp: body.otp,
    });
    if (!ok) {
      otpReq!.set({ failedAttempts: (otpReq!.failedAttempts ?? 0) + 1 });
      await otpReq!.save();
      throw unauthorized('Invalid or expired OTP');
    }
    if (otpReq) {
      otpReq.set({ verifiedAt: new Date() });
      await otpReq.save();
    }

    // ---- Resolve or create the user (Option C: hybrid provisioning) ----
    let user =
      (phone ? await User.findOne({ phone }) : null) ??
      (email ? await User.findOne({ email }) : null);

    let createdNew = false;
    let acceptedInviteInviterId: string | null = null;

    if (!user) {
      // Path 1: invite token
      let companyId: string | null = null;
      let role: 'employee' | 'manager' | 'admin' = 'employee';
      let track: 'admin' | 'employee' = 'employee';
      let inviteShiftId: string | null = null;

      if (body.inviteToken) {
        const invite = await Invite.findOne({ token: body.inviteToken, acceptedAt: null });
        if (!invite) throw badRequest('Invalid or used invite token');
        if (email && invite.email !== email) throw badRequest('Invite does not match this email');
        if (phone && invite.phone && invite.phone !== phone) throw badRequest('Invite does not match this phone');
        companyId = String(invite.companyId);
        role = invite.role;
        acceptedInviteInviterId = String(invite.invitedBy);
        inviteShiftId = invite.shiftId ? String(invite.shiftId) : null;
        // Invites create 'employee' or 'manager'; both ride the employee journey track.
        // Only the original company creator gets the admin track.
        track = 'employee';
        invite.set({ acceptedAt: new Date() });
        await invite.save();
      } else if (body.companyCode) {
        // Path 2: company joining code
        const company = await Company.findOne({ code: body.companyCode.toUpperCase() });
        if (!company) throw badRequest('Invalid company code');
        companyId = String(company._id);
        role = 'employee';
        track = 'employee';
      } else if (email || phone) {
        // Path 3: pending invite that auto-matches exactly by email or phone
        const invite = await Invite.findOne({
          acceptedAt: null,
          ...(email ? { email } : { phone }),
        });
        if (invite) {
          companyId = String(invite.companyId);
          role = invite.role;
          acceptedInviteInviterId = String(invite.invitedBy);
          inviteShiftId = invite.shiftId ? String(invite.shiftId) : null;
          track = 'employee';
          invite.set({ acceptedAt: new Date() });
          await invite.save();
        }
      }

      if (!companyId) {
        const fallbackCompanyName = email?.split('@')[1]?.split('.')[0] || 'My Company';
        const company = await Company.create({ name: body.companyName?.trim() || fallbackCompanyName });
        companyId = String(company._id);
        role = 'admin';
        track = 'admin';

        // Auto-seed Morning Shift for new companies
        try {
          const morningTemplate = DEFAULT_SHIFT_TEMPLATES.find(t => t.type === 'morning') ?? DEFAULT_SHIFT_TEMPLATES[0];
          const defaultShift = await Shift.create({ ...morningTemplate, companyId });
          inviteShiftId = String(defaultShift._id);
        } catch (_seedErr) {
          // Non-blocking: company creation succeeds even if shift seed fails
        }
      }

      user = await User.create({
        companyId,
        name: body.name?.trim() || (email ? email.split('@')[0] : phone ?? 'Employee'),
        email: email ?? `otp-${Date.now()}-${randomBytes(3).toString('hex')}@availo.local`,
        ...(phone ? { phone } : {}),
        role,
        gamification: { track },
        ...(inviteShiftId ? { defaultShiftId: inviteShiftId } : {}),
      });
      createdNew = true;
      await awardMilestone(String(user._id), 'account_created').catch(() => null);
      if (role !== 'admin') {
        if (acceptedInviteInviterId) {
          await awardFirstEmployeeJoinedIfEligible(acceptedInviteInviterId).catch(() => null);
        }
        await awardAddTeamMembersIfEligible(String(user.companyId)).catch(() => null);
      }
    } else if (phone && !user.phone) {
      // Existing user signing in via phone for the first time — link the phone.
      user.set({ phone });
      await user.save();
    }

    // Award the Authentica login milestone (idempotent)
    await awardMilestone(String(user._id), 'login_authentica').catch(() => null);

    const accessToken = signAccessToken({
      sub: String(user._id),
      companyId: String(user.companyId),
      role: user.role as any,
    });
    const refreshToken = signRefreshToken({ sub: String(user._id) });
    user.refreshTokens.push(refreshToken);
    await user.save();

    const checkInCount = await Attendance.countDocuments({ userId: user._id });

    await recordAudit({
      companyId: String(user.companyId),
      actorId: String(user._id),
      action: createdNew ? 'auth.otp_signup' : 'auth.otp_login',
      targetType: 'User',
      targetId: String(user._id),
      metadata: {
        channel: otpReq?.channel ?? 'email',
        destination: phone ? maskPhone(phone) : maskEmail(email!),
        live: AUTHENTICA_LIVE(),
      },
      ip: req.ip,
    });

    if (AUTHENTICA_MOCK_ENABLED()) {
      logger.warn('[authentica:mock] OTP verified — set AUTHENTICA_API_KEY for production');
    }

    res.status(createdNew ? 201 : 200).json({
      user: serialize(user, checkInCount),
      accessToken,
      refreshToken,
    });
  } catch (err) {
    next(err);
  }
});
