import { Router } from 'express';
import { z } from 'zod';
import { validateBody } from '../middleware/validate.js';
import { requireAuth, type AuthedRequest } from '../middleware/auth.js';
import { User } from '../models/User.js';
import { awardMilestone, checkFullSecurityUnlocked } from '../services/gamification.js';
import { recordAudit } from '../services/audit.js';
import type { MilestoneKey } from '@availo/shared';
import { badRequest, notFound, unauthorized } from '../lib/errors.js';
import { BiometricSample } from '../models/BiometricSample.js';
import { encryptSample, decryptSample } from '../lib/biometricCrypto.js';
import { verifyByFace, verifyByVoice, AUTHENTICA_LIVE } from '../lib/authentica.js';

export const biometricsRouter = Router();

/**
 * BRD §FR-C.01 — Biometric Privacy Notice (PDPL).
 * Bump this when the privacy text materially changes; users will be re-prompted.
 */
export const BIOMETRIC_PRIVACY_VERSION = '1.0';

// Reasonable upper bounds before we hit BSON / network limits.
const MAX_FACE_SAMPLE_BYTES = 1_500_000; // ~1.5 MB raw → ~2 MB base64
const MAX_VOICE_SAMPLE_BYTES = 3_000_000; // 10s mono PCM @ 16kHz fits comfortably

const EnrollSchema = z.object({
  kind: z.enum(['fingerprint', 'face', 'voice']),
  // Required for face/voice; ignored for fingerprint (which uses on-device only).
  sample: z.string().optional(),
});

const VerifySchema = z.object({
  kind: z.enum(['face', 'voice']),
  sample: z.string().min(1),
});

const PrivacyAcceptSchema = z.object({
  version: z.string().min(1).max(16),
});

const KIND_MILESTONE: Record<z.infer<typeof EnrollSchema>['kind'], MilestoneKey> = {
  fingerprint: 'fingerprint_setup',
  face: 'face_setup',
  voice: 'voice_setup',
};

biometricsRouter.get('/privacy', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const user = await User.findById(req.auth!.sub).select({ biometrics: 1 }).lean();
    if (!user) throw notFound();
    const accepted = (user as any).biometrics?.privacyAcceptedVersion;
    res.json({
      currentVersion: BIOMETRIC_PRIVACY_VERSION,
      acceptedVersion: accepted ?? null,
      acceptedAt: (user as any).biometrics?.privacyAcceptedAt ?? null,
      requiresAcceptance: accepted !== BIOMETRIC_PRIVACY_VERSION,
    });
  } catch (err) {
    next(err);
  }
});

biometricsRouter.post(
  '/privacy/accept',
  requireAuth,
  validateBody(PrivacyAcceptSchema),
  async (req: AuthedRequest, res, next) => {
    try {
      const { version } = req.body as { version: string };
      if (version !== BIOMETRIC_PRIVACY_VERSION) {
        throw badRequest(`Outdated privacy version (expected ${BIOMETRIC_PRIVACY_VERSION})`);
      }
      const user = await User.findById(req.auth!.sub);
      if (!user) throw notFound();
      const at = new Date();
      user.biometrics!.privacyAcceptedVersion = version;
      user.biometrics!.privacyAcceptedAt = at;
      await user.save();
      await recordAudit({
        companyId: req.auth!.companyId,
        actorId: req.auth!.sub,
        action: 'biometric.privacy.accepted',
        targetType: 'User',
        targetId: req.auth!.sub,
        metadata: { version },
        ip: req.ip,
      });
      res.json({ ok: true, version, acceptedAt: at.toISOString() });
    } catch (err) {
      next(err);
    }
  },
);

biometricsRouter.post(
  '/enroll',
  requireAuth,
  validateBody(EnrollSchema),
  async (req: AuthedRequest, res, next) => {
    try {
      const { kind, sample } = req.body as { kind: 'fingerprint' | 'face' | 'voice'; sample?: string };
      const user = await User.findById(req.auth!.sub);
      if (!user) throw notFound();
      // BRD §FR-C.01: cannot collect biometrics without an active consent.
      if (user.biometrics!.privacyAcceptedVersion !== BIOMETRIC_PRIVACY_VERSION) {
        throw badRequest('Biometric privacy notice must be accepted first');
      }

      if (kind === 'face' || kind === 'voice') {
        if (!sample) throw badRequest(`A ${kind} sample is required`);
        const max = kind === 'face' ? MAX_FACE_SAMPLE_BYTES : MAX_VOICE_SAMPLE_BYTES;
        if (sample.length > max) throw badRequest(`${kind} sample is too large`);
        const encrypted = encryptSample(sample);
        await BiometricSample.findOneAndUpdate(
          { userId: user._id, kind },
          { $set: { payload: encrypted, bytes: sample.length, userId: user._id, kind } },
          { upsert: true, new: true, setDefaultsOnInsert: true },
        );
      }

      if (kind === 'fingerprint') user.biometrics!.fingerprintEnrolled = true;
      if (kind === 'face') user.biometrics!.faceEnrolled = true;
      if (kind === 'voice') user.biometrics!.voiceEnrolled = true;
      await user.save();
      const milestone = await awardMilestone(String(user._id), KIND_MILESTONE[kind as keyof typeof KIND_MILESTONE]);
      const activeBiometricCount = [
        user.biometrics!.fingerprintEnrolled,
        user.biometrics!.faceEnrolled,
        user.biometrics!.voiceEnrolled,
      ].filter(Boolean).length;
      const biometricPro = activeBiometricCount >= 2
        ? await awardMilestone(String(user._id), 'biometric_pro').catch(() => null)
        : null;
      const fullSecurity = await checkFullSecurityUnlocked(String(user._id));
      await recordAudit({
        companyId: req.auth!.companyId,
        actorId: req.auth!.sub,
        action: `biometric.${kind}.enrolled`,
        targetType: 'User',
        targetId: req.auth!.sub,
        metadata: { fullSecurityUnlocked: !!fullSecurity },
        ip: req.ip,
      });
      res.json({ biometrics: user.biometrics, milestone, biometricPro, fullSecurity });
    } catch (err) {
      next(err);
    }
  },
);

biometricsRouter.post('/dismiss-boost', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    await User.updateOne({ _id: req.auth!.sub }, { $set: { 'flags.dismissedBoostSecurityPrompt': true } });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/biometrics — current enrollment state for the user. Used by the
 * biometric-management screen to render the list with statuses (BRD §FR-C.07).
 */
biometricsRouter.get('/', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const user = await User.findById(req.auth!.sub).select({ biometrics: 1 }).lean();
    if (!user) throw notFound();
    const b = (user as any).biometrics ?? {};
    const methods = [
      { kind: 'fingerprint', enrolled: !!b.fingerprintEnrolled },
      { kind: 'face', enrolled: !!b.faceEnrolled },
      { kind: 'voice', enrolled: !!b.voiceEnrolled },
    ];
    const activeCount = methods.filter((m) => m.enrolled).length;
    res.json({ methods, activeCount });
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/biometrics/:kind — disable / delete one method.
 * BRD §FR-C.07: cannot remove the last active biometric without a fallback.
 */
biometricsRouter.delete(
  '/:kind',
  requireAuth,
  async (req: AuthedRequest, res, next) => {
    try {
      const kind = String(req.params.kind ?? '');
      if (!['fingerprint', 'face', 'voice'].includes(kind)) throw badRequest('Invalid kind');
      const user = await User.findById(req.auth!.sub);
      if (!user) throw notFound();
      const b = user.biometrics!;
      const enrolledKinds = (
        ['fingerprint', 'face', 'voice'] as const
      ).filter((k) => (b as any)[`${k}Enrolled`]);
      if (enrolledKinds.length <= 1 && enrolledKinds[0] === kind) {
        throw badRequest('Cannot delete the last active biometric — enrol another method first');
      }
      if (kind === 'fingerprint') b.fingerprintEnrolled = false;
      if (kind === 'face') b.faceEnrolled = false;
      if (kind === 'voice') b.voiceEnrolled = false;
      await user.save();
      if (kind === 'face' || kind === 'voice') {
        await BiometricSample.deleteOne({ userId: user._id, kind }).catch(() => null);
      }
      await recordAudit({
        companyId: req.auth!.companyId,
        actorId: req.auth!.sub,
        action: `biometric.${kind}.deleted`,
        targetType: 'User',
        targetId: req.auth!.sub,
        ip: req.ip,
      });
      res.json({ biometrics: user.biometrics });
    } catch (err) {
      next(err);
    }
  },
);


/**
 * POST /api/biometrics/verify
 * Verifies a fresh face/voice sample against the enrolled reference via Authentica.
 * BRD §FR-C.03 (face anti-spoofing) + §FR-C.04 (voice match).
 * Audit-logs every attempt — success and failure.
 */
biometricsRouter.post(
  '/verify',
  requireAuth,
  validateBody(VerifySchema),
  async (req: AuthedRequest, res, next) => {
    try {
      const { kind, sample } = req.body as { kind: 'face' | 'voice'; sample: string };
      const stored = await BiometricSample.findOne({ userId: req.auth!.sub, kind });
      if (!stored) throw badRequest(`No enrolled ${kind} on file`);

      const reference = decryptSample(stored.payload);
      let match = false;
      try {
        if (kind === 'face') {
          match = await verifyByFace({
            userId: req.auth!.sub,
            registeredFaceImage: reference,
            queryFaceImage: sample,
          });
        } else {
          match = await verifyByVoice({
            userId: req.auth!.sub,
            registeredAudio: reference,
            queryAudio: sample,
          });
        }
      } catch (e: any) {
        await recordAudit({
          companyId: req.auth!.companyId,
          actorId: req.auth!.sub,
          action: `biometric.${kind}.verify_error`,
          metadata: { error: String(e?.message ?? e), live: AUTHENTICA_LIVE() },
          ip: req.ip,
        });
        throw e;
      }

      await recordAudit({
        companyId: req.auth!.companyId,
        actorId: req.auth!.sub,
        action: match ? `biometric.${kind}.verified` : `biometric.${kind}.rejected`,
        targetType: 'User',
        targetId: req.auth!.sub,
        metadata: { live: AUTHENTICA_LIVE() },
        ip: req.ip,
      });

      if (!match) throw unauthorized(`${kind} did not match`);
      res.json({ ok: true, kind, live: AUTHENTICA_LIVE() });
    } catch (err) {
      next(err);
    }
  },
);
