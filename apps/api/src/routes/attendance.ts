import { Router } from 'express';
import { Types } from 'mongoose';
import { CheckInSchema, CheckOutSchema, GpsMismatchSchema, badgeForTotalPoints } from '@availo/shared';
import { validateBody } from '../middleware/validate.js';
import { requireAuth, type AuthedRequest } from '../middleware/auth.js';
import { Attendance } from '../models/Attendance.js';
import { User } from '../models/User.js';
import { Company } from '../models/Company.js';
import { Shift } from '../models/Shift.js';
import { RequestModel } from '../models/Request.js';
import { MilestoneDefinition } from '../models/MilestoneDefinition.js';
import { UserMilestone } from '../models/UserMilestone.js';
import { awardMilestone, awardTeamPlayerIfEligible, bumpStreakIfNeeded } from '../services/gamification.js';
import { ensureMilestoneDefinitions } from '../services/seedMilestones.js';
import { emitToCompany } from '../realtime/io.js';
import { recordAudit } from '../services/audit.js';
import { badRequest, notFound, HttpError } from '../lib/errors.js';
import { haversineMetres } from '../lib/geo.js';
import { notifyCompanyManagers } from '../services/notifications.js';

export const attendanceRouter = Router();

function pointsForCompletedAttendance(_durationMinutes: number, _earlyCheckout: boolean) {
  return 0;
}

function zonedDateParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    hourCycle: 'h23',
  }).formatToParts(date);
  const value = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return {
    year: value('year'),
    month: value('month'),
    day: value('day'),
    hour: value('hour'),
    minute: value('minute'),
    second: value('second'),
  };
}

function localDateTimeToUtc(local: { year: number; month: number; day: number; hour: number; minute: number; second?: number }, timeZone: string) {
  let utc = new Date(Date.UTC(local.year, local.month - 1, local.day, local.hour, local.minute, local.second ?? 0));
  for (let i = 0; i < 3; i += 1) {
    const actual = zonedDateParts(utc, timeZone);
    const desiredMs = Date.UTC(local.year, local.month - 1, local.day, local.hour, local.minute, local.second ?? 0);
    const actualMs = Date.UTC(actual.year, actual.month - 1, actual.day, actual.hour, actual.minute, actual.second);
    utc = new Date(utc.getTime() + desiredMs - actualMs);
  }
  return utc;
}

function isOnTimeCheckIn(checkInAt: Date, shift: { startTime: string; endTime: string; timezone?: string; crossesMidnight?: boolean }) {
  const timeZone = shift.timezone || 'Asia/Riyadh';
  const [startHour, startMinute] = shift.startTime.split(':').map(Number);
  const [endHour, endMinute] = shift.endTime.split(':').map(Number);
  if (startHour == null || startMinute == null || endHour == null || endMinute == null) return false;

  const localCheckIn = zonedDateParts(checkInAt, timeZone);
  let startDay = localCheckIn.day;
  let startMonth = localCheckIn.month;
  let startYear = localCheckIn.year;

  const checkInMinutes = localCheckIn.hour * 60 + localCheckIn.minute;
  const endMinutes = endHour * 60 + endMinute;
  if (shift.crossesMidnight && checkInMinutes <= endMinutes) {
    const previousLocalDay = localDateTimeToUtc(
      { year: localCheckIn.year, month: localCheckIn.month, day: localCheckIn.day, hour: 12, minute: 0 },
      timeZone,
    );
    previousLocalDay.setUTCDate(previousLocalDay.getUTCDate() - 1);
    const previousParts = zonedDateParts(previousLocalDay, timeZone);
    startDay = previousParts.day;
    startMonth = previousParts.month;
    startYear = previousParts.year;
  }

  const shiftStartAt = localDateTimeToUtc(
    { year: startYear, month: startMonth, day: startDay, hour: startHour, minute: startMinute },
    timeZone,
  );

  return checkInAt.getTime() <= shiftStartAt.getTime();
}

async function syncJourneyMilestoneCompletion(user: any, milestoneId: string, completedAt: Date) {
  await ensureMilestoneDefinitions(user.companyId);
  const definition = await MilestoneDefinition.findOne({
    companyId: user.companyId,
    id: milestoneId,
    active: true,
  });
  if (!definition) return;

  await UserMilestone.updateOne(
    {
      userId: user._id,
      companyId: user.companyId,
      milestoneId,
    },
    {
      $setOnInsert: {
        userId: user._id,
        companyId: user.companyId,
        milestoneId,
        milestoneDefinitionId: definition._id,
        completedAt,
        pointsEarned: 0,
        repeatCount: 1,
      },
    },
    { upsert: true },
  );
}

type CompanyLocationCandidate = {
  label?: string;
  latitude?: number;
  longitude?: number;
  radiusMeters?: number;
};

function getCompanyLocationCandidates(company: any): CompanyLocationCandidate[] {
  return [
    company?.location,
    ...((company?.approvedLocations ?? []) as CompanyLocationCandidate[]),
  ].filter((location) => typeof location?.latitude === 'number' && typeof location?.longitude === 'number');
}

function getNearestCompanyLocation(
  latitude: number | undefined,
  longitude: number | undefined,
  company: any,
) {
  if (latitude == null || longitude == null) {
    return { distance: null as number | null, radius: 150, matched: false };
  }

  let nearest: { distance: number; radius: number } | null = null;
  for (const location of getCompanyLocationCandidates(company)) {
    const radius = location.radiusMeters ?? 150;
    const distance = haversineMetres(
      { latitude, longitude },
      { latitude: location.latitude!, longitude: location.longitude! },
    );
    if (!nearest || distance < nearest.distance) {
      nearest = { distance, radius };
    }
    if (distance <= radius) {
      return { distance, radius, matched: true };
    }
  }

  return {
    distance: nearest?.distance ?? null,
    radius: nearest?.radius ?? 150,
    matched: false,
  };
}

attendanceRouter.post(
  '/check-in/preflight',
  requireAuth,
  validateBody(CheckInSchema.pick({ latitude: true, longitude: true })),
  async (req: AuthedRequest, res, next) => {
    try {
      const { latitude, longitude } = req.body as { latitude?: number; longitude?: number };
      const [open, company] = await Promise.all([
        Attendance.findOne({ userId: req.auth!.sub, checkOutAt: null }),
        Company.findById(req.auth!.companyId).select({ location: 1, approvedLocations: 1, settings: 1 }).lean(),
      ]);
      if (open) throw badRequest('You already have an active shift');

      const remoteAllowed = (company as any)?.settings?.allowRemoteCheckIn === true;
      const nearest = getNearestCompanyLocation(latitude, longitude, company);
      if (!nearest.matched && !remoteAllowed) {
        throw new HttpError(409, 'Outside the geofence', {
          code: 'GPS_MISMATCH',
          distanceMetres: nearest.distance != null ? Math.round(nearest.distance) : null,
          radiusMetres: nearest.radius,
        });
      }

      res.json({
        ok: true,
        distanceMetres: nearest.distance != null ? Math.round(nearest.distance) : null,
        radiusMetres: nearest.radius,
      });
    } catch (err) {
      next(err);
    }
  },
);

attendanceRouter.post(
  '/check-in',
  requireAuth,
  validateBody(CheckInSchema),
  async (req: AuthedRequest, res, next) => {
    try {
      const {
        latitude,
        longitude,
        biometricVerified,
        idempotencyKey,
        capturedAt,
        approvedRequestId,
      } = req.body as any;
      const userId = req.auth!.sub;

      // BRD §FR-D.08 — idempotent replay from the offline queue.
      if (idempotencyKey) {
        const dup = await Attendance.findOne({ checkInIdempotencyKey: idempotencyKey, userId });
        if (dup) {
          return res.status(200).json({ attendance: dup, milestone: null, replayed: true });
        }
      }

      const [open, company, user] = await Promise.all([
        Attendance.findOne({ userId, checkOutAt: null }),
        Company.findById(req.auth!.companyId).select({ location: 1, approvedLocations: 1, settings: 1 }).lean(),
        User.findById(userId),
      ]);
      if (open) throw badRequest('You already have an active shift');
      if (!user) throw notFound('User not found');
      const isInitialCheckIn = !user.flags!.hasCheckedInOnce;

      // Auto-resolve shift: user's defaultShiftId → fallback to first active company shift
      let shift: any = null;
      if ((user as any).defaultShiftId) {
        shift = await Shift.findOne({ _id: (user as any).defaultShiftId, companyId: req.auth!.companyId, active: true }).lean();
      }
      if (!shift) {
        shift = await Shift.findOne({ companyId: req.auth!.companyId, active: true }).sort({ createdAt: 1 }).lean();
      }

      // BRD §FR-F.03 — geofence enforcement.
      // Compute distance from the company's office; if outside the allowed
      // radius, the only way to proceed is with an approved GPS-mismatch
      // request id or an explicit company remote-check-in setting.
      let distance: number | null = null;
      let remoteApproved = false;
      const remoteAllowed = (company as any)?.settings?.allowRemoteCheckIn === true;
      const nearest = getNearestCompanyLocation(latitude, longitude, company);
      distance = nearest.distance;

      if (approvedRequestId) {
        const approvedReq = await RequestModel.findOne({
          _id: approvedRequestId,
          companyId: req.auth!.companyId,
          userId,
          type: 'gps_mismatch',
          status: 'approved',
        });
        if (!approvedReq) throw badRequest('Approval not found or not approved');
        remoteApproved = true;
      } else if (
        !nearest.matched &&
        !remoteAllowed &&
        !idempotencyKey // offline replay can't re-prompt for approval; trust the client copy
      ) {
        // User is outside the geofence and we don't have an approval yet.
        throw new HttpError(409, 'Outside the geofence — submit a GPS mismatch request', {
          code: 'GPS_MISMATCH',
          distanceMetres: distance != null ? Math.round(distance) : null,
          radiusMetres: nearest.radius,
        });
      }

      // Trust client-supplied capturedAt only when an idempotencyKey is present
      // (offline replay). Cap to 24 hours back to prevent abuse.
      const checkInAt =
        idempotencyKey && capturedAt
          ? new Date(Math.max(Date.parse(capturedAt), Date.now() - 24 * 3_600_000))
          : new Date();

      const attendance = await Attendance.create({
        companyId: req.auth!.companyId,
        userId,
        ...(shift ? { shiftId: shift._id } : {}),
        checkInAt,
        checkInLocation: { latitude, longitude },
        checkInBiometric: !!biometricVerified,
        ...(idempotencyKey ? { checkInIdempotencyKey: idempotencyKey } : {}),
        syncedFromOffline: !!idempotencyKey,
        remoteApproved,
        remoteApprovedRequestId: approvedRequestId ? new Types.ObjectId(approvedRequestId) : null,
        distanceMetres: distance != null ? Math.round(distance) : null,
      });

      if (approvedRequestId) {
        await RequestModel.updateOne(
          { _id: approvedRequestId, userId, type: 'gps_mismatch', status: 'approved' },
          { $set: { status: 'resolved' } },
        );
      }

      const streakResult = await bumpStreakIfNeeded(userId, attendance.checkInAt);
      const streakAward = streakResult?.streakAward ?? null;
      const onTimeCheckIn = shift ? isOnTimeCheckIn(attendance.checkInAt, shift) : false;
      if (onTimeCheckIn) {
        await awardMilestone(userId, 'on_time_checkin').catch(() => null);
      }

      let milestone = null;
      if (latitude != null && longitude != null) {
        await awardMilestone(userId, 'location_access').catch(() => null);
        await syncJourneyMilestoneCompletion(user, 'location-access', attendance.checkInAt);
      }
      await syncJourneyMilestoneCompletion(user, 'check-in', attendance.checkInAt);
      if (isInitialCheckIn) {
        milestone = await awardMilestone(userId, 'first_check_in');
        await syncJourneyMilestoneCompletion(user, 'check-in', attendance.checkInAt);
        await User.updateOne({ _id: userId }, { $set: { 'flags.hasCheckedInOnce': true } });
      }

      await recordAudit({
        companyId: req.auth!.companyId,
        actorId: userId,
        action: 'attendance.check_in',
        targetType: 'Attendance',
        targetId: String(attendance._id),
        metadata: {
          biometric: !!biometricVerified,
          onTimeCheckIn,
          shiftStartTime: shift?.startTime ?? null,
          gracePeriodMinutes: 0,
          location: latitude != null && longitude != null ? { latitude, longitude } : null,
        },
        ip: req.ip,
      });

      emitToCompany(req.auth!.companyId, 'attendance:check-in', {
        userId,
        attendanceId: String(attendance._id),
      });

      const updatedUser = await User.findById(userId).select({ gamification: 1 }).lean();
      const g = (updatedUser as any)?.gamification ?? {};

      res.status(201).json({
        attendance,
        milestone,
        streakAward,
        gamification: {
          balancePoints: g.balancePoints ?? 0,
          totalPoints: g.totalPoints ?? 0,
          badge: badgeForTotalPoints(g.totalPoints ?? 0),
          streakDays: g.streakDays ?? 0,
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

attendanceRouter.post(
  '/check-out',
  requireAuth,
  validateBody(CheckOutSchema),
  async (req: AuthedRequest, res, next) => {
    try {
      const { attendanceId, latitude, longitude, idempotencyKey, capturedAt } = req.body as any;

      // Idempotent replay: if we've already checked this one out under the same
      // key, return the prior result (no double-points / double-audit).
      if (idempotencyKey) {
        const dup = await Attendance.findOne({
          checkOutIdempotencyKey: idempotencyKey,
          userId: req.auth!.sub,
        });
        if (dup) {
          return res.status(200).json({ attendance: dup, replayed: true });
        }
      }

      const [attendance, company] = await Promise.all([
        Attendance.findOne({
          _id: attendanceId,
          userId: req.auth!.sub,
        }),
        Company.findById(req.auth!.companyId).select({ settings: 1, timezone: 1 }).lean(),
      ]);
      if (!attendance) throw notFound('Attendance not found');
      if (attendance.checkOutAt) throw badRequest('Already checked out');

      const threshold = company?.settings?.earlyCheckoutThresholdMinutes ?? 30;

      const checkOutAt =
        idempotencyKey && capturedAt
          ? new Date(Math.max(Date.parse(capturedAt), Date.now() - 24 * 3_600_000))
          : new Date();
      const durationMinutes = Math.round((checkOutAt.getTime() - attendance.checkInAt.getTime()) / 60000);
      const earlyCheckout = durationMinutes < threshold;

      // Preserve all existing fields, only update checkout-related fields
      await Attendance.updateOne(
        { _id: attendanceId },
        {
          $set: {
            checkOutAt,
            checkOutLocation: { latitude, longitude },
            durationMinutes,
            flagged: earlyCheckout,
            flagReason: earlyCheckout ? 'early_checkout' : null,
            checkOutIdempotencyKey: idempotencyKey,
            syncedFromOffline: idempotencyKey ? true : (attendance.syncedFromOffline || false),
          },
        },
      );

      let milestone = null;
      let shiftMilestone = null;
      let teamPlayerMilestone = null;

      if (!earlyCheckout) {
        // BRD Appendix E: on-time checkout earns 5 points; early checkout earns 0.
        shiftMilestone = await awardMilestone(req.auth!.sub, 'on_time_checkout').catch(() => null);
        await awardMilestone(req.auth!.sub, 'full_shift_completed').catch(() => null);
        teamPlayerMilestone = await awardTeamPlayerIfEligible({
          userId: req.auth!.sub,
          companyId: req.auth!.companyId,
          checkOutAt,
          timeZone: company?.timezone ?? 'Asia/Riyadh',
          minimumDurationMinutes: threshold,
        }).catch(() => null);
      }

      let user = await User.findById(req.auth!.sub);
      if (user && !user.flags!.hasCheckedOutOnce) {
        await syncJourneyMilestoneCompletion(user, 'check-out', checkOutAt);
        await syncJourneyMilestoneCompletion(user, 'dashboard', checkOutAt);
        await User.updateOne({ _id: req.auth!.sub }, { $set: { 'flags.hasCheckedOutOnce': true } });
      }

      // Re-fetch attendance to get updated document with all fields
      const updatedAttendance = await Attendance.findById(attendanceId);
      if (!updatedAttendance) throw notFound('Attendance not found after update');

      const attendancePoints = pointsForCompletedAttendance(durationMinutes, earlyCheckout);
      if (updatedAttendance.pointsEarned !== attendancePoints) {
        await Attendance.updateOne({ _id: attendanceId }, { $set: { pointsEarned: attendancePoints } });
      }

      void recordAudit({
        companyId: req.auth!.companyId,
        actorId: req.auth!.sub,
        action: earlyCheckout ? 'attendance.check_out_early' : 'attendance.check_out',
        targetType: 'Attendance',
        targetId: String(updatedAttendance._id),
        metadata: {
          durationMinutes,
          thresholdMinutes: threshold,
          earlyCheckout,
          location: latitude != null && longitude != null ? { latitude, longitude } : null,
        },
        ip: req.ip,
      }).catch(() => null);

      emitToCompany(req.auth!.companyId, 'attendance:check-out', {
        userId: req.auth!.sub,
        attendanceId,
        durationMinutes,
        earlyCheckout,
      });

      const finalUser = await User.findById(req.auth!.sub).select({ gamification: 1 }).lean();
      const g = (finalUser as any)?.gamification ?? {};

      res.json({
        attendance: updatedAttendance,
        milestone,
        shiftMilestone,
        teamPlayerMilestone,
        earlyCheckout,
        threshold,
        pointsEarned: earlyCheckout ? 0 : 5,
        gamification: {
          balancePoints: g.balancePoints ?? 0,
          totalPoints: g.totalPoints ?? 0,
          badge: badgeForTotalPoints(g.totalPoints ?? 0),
          streakDays: g.streakDays ?? 0,
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

attendanceRouter.get('/active', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const attendance = await Attendance.findOne({ userId: req.auth!.sub, checkOutAt: null });
    res.json({ attendance });
  } catch (err) {
    next(err);
  }
});

attendanceRouter.get('/history', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const items = await Attendance.find({ userId: req.auth!.sub })
      .sort({ checkInAt: -1 })
      .limit(30);
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/attendance/gps-mismatch
 * BRD §FR-F.03 — Employee submits a request to check in from outside the
 * geofence. Manager approves via the standard /api/requests/:id/decide
 * endpoint; the mobile then re-tries check-in with `approvedRequestId`.
 */
const MAX_SELFIE_BYTES = 1_500_000;

attendanceRouter.post(
  '/gps-mismatch',
  requireAuth,
  validateBody(GpsMismatchSchema),
  async (req: AuthedRequest, res, next) => {
    try {
      const body = req.body as { shiftId?: string; latitude: number; longitude: number; reason: string; selfie?: string };
      if (body.selfie && body.selfie.length > MAX_SELFIE_BYTES) throw badRequest('Selfie is too large');

      // Compute distance for context — useful for the manager's decision.
      const company = await Company.findById(req.auth!.companyId).select({ location: 1 }).lean();
      let distance: number | null = null;
      const officeLat = (company as any)?.location?.latitude;
      const officeLng = (company as any)?.location?.longitude;
      if (officeLat != null && officeLng != null) {
        distance = Math.round(
          haversineMetres(
            { latitude: body.latitude, longitude: body.longitude },
            { latitude: officeLat, longitude: officeLng },
          ),
        );
      }
      const shift = body.shiftId
        ? await Shift.findOne({ _id: body.shiftId, companyId: req.auth!.companyId })
            .select({ name: 1, startTime: 1, endTime: 1 })
            .lean()
        : null;
      const shiftSummary = shift
        ? `${(shift as any).name ?? 'Shift'} ${(shift as any).startTime ?? ''}-${(shift as any).endTime ?? ''}`.trim()
        : 'Unassigned initial check-in';

      const doc = await RequestModel.create({
        companyId: req.auth!.companyId,
        userId: req.auth!.sub,
        type: 'gps_mismatch',
        payload: {
          ...(body.shiftId ? { shiftId: body.shiftId } : {}),
          latitude: body.latitude,
          longitude: body.longitude,
          reason: body.reason,
          shiftName: (shift as any)?.name ?? null,
          shiftStartTime: (shift as any)?.startTime ?? null,
          shiftEndTime: (shift as any)?.endTime ?? null,
          // Selfie is stored in the request payload (small, transient — we
          // don't archive it on the User. PDPL §19.3: minimise storage.)
          selfie: body.selfie ?? null,
          distanceMetres: distance,
        },
      });

      const requester = await User.findById(req.auth!.sub).select({ name: 1, teamId: 1 }).lean();
      await notifyCompanyManagers({
        companyId: req.auth!.companyId,
        kind: 'request_new',
        actorId: req.auth!.sub,
        subject: 'GPS-mismatch request',
        body: `${(requester as any)?.name ?? 'Someone'} requested GPS approval. Shift: ${shiftSummary} | Distance: ${distance ?? '?'}m | Reason: ${body.reason}`,
        relatedType: 'Request',
        relatedId: String(doc._id),
        metadata: { type: 'gps_mismatch', distanceMetres: distance, shift: shiftSummary },
        teamId: (requester as any)?.teamId ? String((requester as any).teamId) : undefined,
      });

      await recordAudit({
        companyId: req.auth!.companyId,
        actorId: req.auth!.sub,
        action: 'request.gps_mismatch.created',
        targetType: 'Request',
        targetId: String(doc._id),
        metadata: { distanceMetres: distance, reason: body.reason },
        ip: req.ip,
      });

      emitToCompany(req.auth!.companyId, 'request:new', { id: String(doc._id), type: 'gps_mismatch' });

      res.status(201).json({ request: doc });
    } catch (err) {
      next(err);
    }
  },
);
