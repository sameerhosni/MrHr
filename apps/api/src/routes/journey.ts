import { Router } from 'express';
import { badgeForTotalPoints } from '@availo/shared';
import { requireAuth, requireRole, type AuthedRequest } from '../middleware/auth.js';
import { User } from '../models/User.js';
import { Attendance } from '../models/Attendance.js';
import { MilestoneDefinition } from '../models/MilestoneDefinition.js';
import { UserMilestone } from '../models/UserMilestone.js';
import { ensureMilestoneDefinitions } from '../services/seedMilestones.js';
import { awardAddTeamMembersIfEligible } from '../services/gamification.js';
import { notFound } from '../lib/errors.js';

export const journeyRouter = Router();

const ATTENDANCE_AWARDED_MILESTONE_ALIASES: Record<string, string> = {
  'check-in': 'first_check_in',
  'check-out': 'first_check_out',
};

const MR_HR_JOURNEY_IDS = [
  'account-created',
  'login',
  'biometrics',
  'location-access',
  'check-in',
  'check-out',
  'enhance-security',
  'adding-members',
  'exchange-points',
] as const;

const MR_HR_JOURNEY_DEFINITIONS = [
  {
    id: 'account-created',
    section: 'Setup',
    title: 'Account Creation',
    description: 'Welcome screen + Authentica email & OTP signup',
    icon: 'account-check',
    points: 25,
    route: null,
    prereqs: [],
    optional: false,
    repeatable: false,
    autoCompleted: true,
  },
  {
    id: 'login',
    section: 'Setup',
    title: 'Login',
    description: 'Session created after successful OTP authentication',
    icon: 'shield-lock',
    points: 25,
    route: null,
    prereqs: ['account-created'],
    optional: false,
    repeatable: false,
    autoCompleted: true,
  },
  {
    id: 'biometrics',
    section: 'Setup',
    title: 'Biometrics',
    description: 'Enroll fingerprint (mandatory) + optional face & voice',
    icon: 'fingerprint',
    points: 50,
    route: '/biometric-setup',
    prereqs: ['login'],
    optional: false,
    repeatable: false,
    autoCompleted: false,
  },
  {
    id: 'location-access',
    section: 'First Check-in',
    title: 'Location Access',
    description: 'Verify location via BEACON device or GPS',
    icon: 'map-marker',
    points: 25,
    route: null,
    prereqs: ['biometrics'],
    optional: false,
    repeatable: false,
    autoCompleted: true,
  },
  {
    id: 'check-in',
    section: 'First Check-in',
    title: 'Check-In',
    description: 'Start shift with biometric + location verification',
    icon: 'map-clock',
    points: 100,
    route: 'checkin',
    prereqs: ['location-access'],
    optional: false,
    repeatable: false,
    autoCompleted: false,
  },
  {
    id: 'check-out',
    section: 'Growth',
    title: 'Check-Out',
    description: 'End shift with confirmation and time summary',
    icon: 'logout',
    points: 0,
    route: null,
    prereqs: ['check-in'],
    optional: false,
    repeatable: false,
    autoCompleted: true,
  },
  {
    id: 'enhance-security',
    section: 'Growth',
    title: 'Enhance Security',
    description: 'Enroll additional biometrics (face & voice) for stronger verification',
    icon: 'shield-star',
    points: 50,
    route: '/enhance-security',
    prereqs: ['check-out'],
    optional: false,
    repeatable: false,
    autoCompleted: false,
  },
  {
    id: 'adding-members',
    section: 'Growth',
    title: 'Adding Members',
    description: 'Manager invites or adds team members to the workspace',
    icon: 'account-multiple-plus',
    points: 75,
    route: '/invite-members-choice',
    prereqs: [],
    optional: false,
    repeatable: false,
    autoCompleted: false,
  },
  {
    id: 'exchange-points',
    section: 'Growth',
    title: 'Exchange Your Points',
    description: 'Redeem your points for available rewards delivered by email',
    icon: 'gift',
    points: 0,
    route: '/exchange-points',
    prereqs: ['check-out'],
    optional: false,
    repeatable: false,
    autoCompleted: false,
  },
] as const;

const GAMIFICATION_TO_JOURNEY_MILESTONE_ALIASES: Record<string, string> = {
  account_created: 'account-created',
  login_authentica: 'login',
  fingerprint_setup: 'biometrics',
  face_setup: 'face-setup',
  voice_setup: 'voice-setup',
  location_setup: 'location-access',
  full_security_unlocked: 'enhance-security',
  biometric_pro: 'biometric-pro',
  first_check_in: 'check-in',
  first_check_out: 'check-out',
  on_time_checkin: 'on-time-checkin',
  on_time_checkout: 'on-time-checkout',
  full_shift_completed: 'full-shift-completed',
  three_day_streak: 'three-day-streak',
  five_day_streak: 'five-day-streak',
  ten_day_streak: 'ten-day-streak',
  twenty_day_streak: 'twenty-day-streak',
  thirty_day_streak: 'thirty-day-streak',
  team_player: 'team-player',
  points_master: 'points-master',
  first_employee_invited: 'adding-members',
  add_team_members: 'adding-members',
  connect_beacon: 'location-access',
  first_team_report: 'first-team-report',
  weekly_digest_setup: 'weekly-digest-setup',
  dashboard: 'dashboard',
  team_leader_check: 'team-leader-check',
};

const LEGACY_JOURNEY_TO_CURRENT_ALIASES: Record<string, string> = {
  'login-authentica': 'login',
  'fingerprint-setup': 'biometrics',
  'location-setup': 'location-access',
  'first-checkin': 'check-in',
  'first-checkout': 'check-out',
  'add-team-members': 'adding-members',
  'beacon-device': 'location-access',
  'full-security-unlocked': 'enhance-security',
};

const FIRST_CHALLENGE_KEYS = new Set([
  'three-day-streak',
  'five-day-streak',
  'ten-day-streak',
  'twenty-day-streak',
  'thirty-day-streak',
  'team-player',
  'points-master',
]);

function addGamificationAliasesToCompletedMap(user: any, completedMap: Map<string, string>) {
  const fallbackCompletedAt = (user.updatedAt ?? user.createdAt ?? new Date()).toISOString();
  const completedKeys = Array.isArray(user.gamification?.milestonesCompleted)
    ? user.gamification.milestonesCompleted
    : [];

  for (const key of completedKeys) {
    const journeyId = GAMIFICATION_TO_JOURNEY_MILESTONE_ALIASES[key] ?? String(key).replace(/_/g, '-');
    if (!completedMap.has(journeyId)) {
      completedMap.set(journeyId, fallbackCompletedAt);
    }
    if (FIRST_CHALLENGE_KEYS.has(journeyId) && !completedMap.has('exchange-points')) {
      completedMap.set('exchange-points', fallbackCompletedAt);
    }
  }
}

function addUserFlagAliasesToCompletedMap(user: any, completedMap: Map<string, string>) {
  const fallbackCompletedAt = (user.updatedAt ?? user.createdAt ?? new Date()).toISOString();

  if (user.flags?.hasCheckedInOnce && !completedMap.has('check-in')) {
    completedMap.set('check-in', fallbackCompletedAt);
  }

  if (user.flags?.hasCheckedOutOnce) {
    if (!completedMap.has('check-out')) {
      completedMap.set('check-out', fallbackCompletedAt);
    }
  }
}

function journeyIdsForUser(user: any) {
  if (user.role === 'employee') {
    return MR_HR_JOURNEY_IDS.filter((id) => id !== 'adding-members');
  }
  return MR_HR_JOURNEY_IDS;
}

function statusForJourneyMilestone(
  id: string,
  prereqs: string[],
  completedMap: Map<string, string>,
): 'completed' | 'active' | 'locked' {
  if (completedMap.has(id)) return 'completed';
  return prereqs.every((prereq) => completedMap.has(prereq)) ? 'active' : 'locked';
}

async function ensureFirstCheckinJourneyCompletion(user: any) {
  const completedByGamification = user.gamification?.milestonesCompleted?.includes('first_check_in');
  const completedByJourney = await UserMilestone.exists({
    userId: user._id,
    companyId: user.companyId,
    milestoneId: 'check-in',
  });
  if (completedByGamification && completedByJourney) return;

  const firstAttendance = await Attendance.findOne({
    userId: user._id,
    companyId: user.companyId,
  }).sort({ checkInAt: 1 }).select({ checkInAt: 1 });
  if (!firstAttendance) return;

  const definition = await MilestoneDefinition.findOne({
    companyId: user.companyId,
    id: 'check-in',
    active: true,
  });
  if (!definition) return;

  await UserMilestone.updateOne(
    {
      userId: user._id,
      companyId: user.companyId,
      milestoneId: 'check-in',
    },
    {
      $setOnInsert: {
        userId: user._id,
        companyId: user.companyId,
        milestoneId: 'check-in',
        milestoneDefinitionId: definition._id,
        completedAt: firstAttendance.checkInAt,
        pointsEarned: 0,
        repeatCount: 1,
      },
    },
    { upsert: true },
  );

  const g = user.gamification!;
  const milestonesCompleted: string[] = Array.isArray(g.milestonesCompleted) ? [...g.milestonesCompleted] : [];
  if (!milestonesCompleted.includes('first_check_in')) {
    milestonesCompleted.push('first_check_in');
    g.milestonesCompleted = milestonesCompleted;
    await user.save();
  }
}

async function ensureLocationAccessJourneyCompletion(user: any) {
  const completedByJourney = await UserMilestone.exists({
    userId: user._id,
    companyId: user.companyId,
    milestoneId: 'location-access',
  });
  if (completedByJourney) return;

  const completedByGamification = user.gamification?.milestonesCompleted?.some((id: string) =>
    ['location_access', 'location_setup', 'connect_beacon', 'location-access'].includes(id),
  );
  if (completedByGamification) {
    await completeJourneyMilestone(user, 'location-access', user.updatedAt ?? new Date(), 0);
    return;
  }

  const firstLocatedAttendance = await Attendance.findOne({
    userId: user._id,
    companyId: user.companyId,
    'checkInLocation.latitude': { $exists: true, $ne: null },
    'checkInLocation.longitude': { $exists: true, $ne: null },
  }).sort({ checkInAt: 1 }).select({ checkInAt: 1 });
  if (!firstLocatedAttendance) return;

  await completeJourneyMilestone(user, 'location-access', firstLocatedAttendance.checkInAt, 0);
}

async function ensureFirstCheckoutJourneyCompletion(user: any) {
  const completedByJourney = await UserMilestone.exists({
    userId: user._id,
    companyId: user.companyId,
    milestoneId: 'check-out',
  });
  if (completedByJourney) return;

  const firstCheckout = await Attendance.findOne({
    userId: user._id,
    companyId: user.companyId,
    checkOutAt: { $ne: null },
  }).sort({ checkOutAt: 1 }).select({ checkOutAt: 1 });
  if (!firstCheckout?.checkOutAt) return;

  await completeJourneyMilestone(user, 'check-out', firstCheckout.checkOutAt, 0);

  if (!user.flags?.hasCheckedOutOnce) {
    user.flags!.hasCheckedOutOnce = true;
    await user.save();
  }
}

async function completeJourneyMilestone(user: any, milestoneId: string, completedAt = new Date(), pointsEarned?: number) {
  const definition = await MilestoneDefinition.findOne({
    companyId: user.companyId,
    id: milestoneId,
    active: true,
  });
  if (!definition) return null;

  const existingCompletion = await UserMilestone.findOne({
    userId: user._id,
    companyId: user.companyId,
    milestoneId,
  });
  if (existingCompletion && !definition.repeatable) return null;

  const effectivePoints = pointsEarned ?? definition.points;
  if (existingCompletion && definition.repeatable) {
    existingCompletion.repeatCount += 1;
    existingCompletion.completedAt = completedAt;
    existingCompletion.pointsEarned = effectivePoints;
    await existingCompletion.save();
    return definition;
  }

  await UserMilestone.create({
    userId: user._id,
    companyId: user.companyId,
    milestoneId,
    milestoneDefinitionId: definition._id,
    completedAt,
    pointsEarned: effectivePoints,
    repeatCount: 1,
  });
  return definition;
}

function addLegacyJourneyAliasesToCompletedMap(completedMap: Map<string, string>) {
  for (const [legacyId, currentId] of Object.entries(LEGACY_JOURNEY_TO_CURRENT_ALIASES)) {
    const completedAt = completedMap.get(legacyId);
    if (completedAt && !completedMap.has(currentId)) {
      completedMap.set(currentId, completedAt);
    }
  }
}

// Get user's journey with dynamic milestones from database
journeyRouter.get('/me', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    let user = await User.findById(req.auth!.sub);
    if (!user) throw notFound();

    if (user.role === 'admin') {
      await awardAddTeamMembersIfEligible(String(user.companyId)).catch(() => null);
      user = await User.findById(req.auth!.sub);
      if (!user) throw notFound();
    }

    // Ensure milestone definitions exist for the company
    await ensureMilestoneDefinitions(user.companyId as any);
    await ensureLocationAccessJourneyCompletion(user);
    await ensureFirstCheckinJourneyCompletion(user);
    await ensureFirstCheckoutJourneyCompletion(user);

    const visibleJourneyIds = journeyIdsForUser(user);
    const definitions = MR_HR_JOURNEY_DEFINITIONS.filter((def) => visibleJourneyIds.includes(def.id as any));

    // Get user's completed milestones
    const completedMilestones = await UserMilestone.find({
      userId: user._id,
      companyId: user.companyId,
    }).sort({ completedAt: 1 });

    // Create a map of completed milestone IDs with completion timestamps
    const completedMap = new Map(
      completedMilestones.map((m) => [m.milestoneId, m.completedAt.toISOString()])
    );
    addLegacyJourneyAliasesToCompletedMap(completedMap);
    addGamificationAliasesToCompletedMap(user, completedMap);
    addUserFlagAliasesToCompletedMap(user, completedMap);

    const milestones = definitions.map((def) => {
      const status = statusForJourneyMilestone(def.id, [...def.prereqs], completedMap);
      const completedAt = completedMap.get(def.id) || null;

      return {
        id: def.id,
        section: def.section,
        title: def.title,
        description: def.description,
        icon: def.icon,
        points: def.points,
        route: def.route,
        prereqs: def.prereqs,
        autoCompleted: def.autoCompleted,
        optional: def.optional,
        repeatable: def.repeatable,
        status,
        completed: status === 'completed',
        completedAt,
      };
    });

    const g = user.gamification!;
    const track = (g.track as 'admin' | 'employee') ?? (user.role === 'admin' ? 'admin' : 'employee');

    res.json({
      track,
      milestones,
      balancePoints: g.balancePoints ?? 0,
      totalPoints: g.totalPoints ?? 0,
      streakDays: g.streakDays ?? 0,
      badge: badgeForTotalPoints(g.totalPoints ?? 0),
    });
  } catch (err) {
    next(err);
  }
});

// Complete a milestone
journeyRouter.post('/complete/:milestoneId', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const requestedMilestoneId = String(req.params.milestoneId ?? '');
    const milestoneId = LEGACY_JOURNEY_TO_CURRENT_ALIASES[requestedMilestoneId] ?? requestedMilestoneId;
    const user = await User.findById(req.auth!.sub);
    if (!user) throw notFound();

    if (milestoneId === 'team-leader-check' && !['admin', 'manager'].includes(user.role)) {
      return res.status(403).json({ error: 'Team Leader Check requires manager or admin sign-off' });
    }

    // Ensure definitions exist so the lookup never 404s on a freshly-created company
    await ensureMilestoneDefinitions(user.companyId as any);

    // Find the milestone definition
    const definition = await MilestoneDefinition.findOne({
      companyId: user.companyId,
      id: milestoneId,
      active: true,
    });

    if (!definition) {
      return res.status(404).json({ error: 'Milestone not found' });
    }

    // Check if already completed (unless repeatable)
    const existingCompletion = await UserMilestone.findOne({
      userId: user._id,
      companyId: user.companyId,
      milestoneId,
    });

    let newlyCompleted = false;

    // For repeatable milestones, increment repeat count
    if (existingCompletion && definition.repeatable) {
      existingCompletion.repeatCount += 1;
      existingCompletion.completedAt = new Date();
      await existingCompletion.save();
      newlyCompleted = true;
    } else if (!existingCompletion) {
      const attendanceAwardedAlias = ATTENDANCE_AWARDED_MILESTONE_ALIASES[milestoneId as string];
      const alreadyAwardedByAttendance =
        attendanceAwardedAlias && user.gamification?.milestonesCompleted?.includes(attendanceAwardedAlias as any);

      // Create new completion record
      await UserMilestone.create({
        userId: user._id,
        companyId: user.companyId,
        milestoneId,
        milestoneDefinitionId: definition._id,
        completedAt: new Date(),
        pointsEarned: alreadyAwardedByAttendance ? 0 : definition.points,
        repeatCount: 1,
      });

      // Update user's gamification data
      const g = user.gamification!;
      const milestonesCompleted: string[] = Array.isArray(g.milestonesCompleted) ? [...g.milestonesCompleted] : [];
      if (!milestonesCompleted.includes(milestoneId as string)) {
        milestonesCompleted.push(milestoneId as string);
        g.milestonesCompleted = milestonesCompleted;
      }
      if (!alreadyAwardedByAttendance) {
        g.balancePoints = (g.balancePoints ?? 0) + definition.points;
        g.totalPoints = (g.totalPoints ?? 0) + definition.points;
      }

      g.badge = badgeForTotalPoints(g.totalPoints ?? 0);

      await user.save();
      newlyCompleted = true;
    }

    // Get updated journey
    await ensureMilestoneDefinitions(user.companyId as any);
    const visibleJourneyIds = journeyIdsForUser(user);
    const definitions = MR_HR_JOURNEY_DEFINITIONS.filter((def) => visibleJourneyIds.includes(def.id as any));

    const completedMilestones = await UserMilestone.find({
      userId: user._id,
      companyId: user.companyId,
    }).sort({ completedAt: 1 });

    const completedMap = new Map(
      completedMilestones.map((m) => [m.milestoneId, m.completedAt.toISOString()])
    );
    addLegacyJourneyAliasesToCompletedMap(completedMap);
    addGamificationAliasesToCompletedMap(user, completedMap);
    addUserFlagAliasesToCompletedMap(user, completedMap);

    const milestones = definitions.map((def) => {
      const status = statusForJourneyMilestone(def.id, [...def.prereqs], completedMap);
      const completedAt = completedMap.get(def.id) || null;

      return {
        id: def.id,
        section: def.section,
        title: def.title,
        description: def.description,
        icon: def.icon,
        points: def.points,
        route: def.route,
        prereqs: def.prereqs,
        autoCompleted: def.autoCompleted,
        optional: def.optional,
        repeatable: def.repeatable,
        status,
        completed: status === 'completed',
        completedAt,
      };
    });

    const g = user.gamification!;

    res.json({
      track: g.track,
      milestones,
      balancePoints: g.balancePoints ?? 0,
      totalPoints: g.totalPoints ?? 0,
      streakDays: g.streakDays ?? 0,
      badge: badgeForTotalPoints(g.totalPoints ?? 0),
      newlyCompleted: newlyCompleted ? definition : null,
    });
  } catch (err) {
    next(err);
  }
});

journeyRouter.post(
  '/team-leader-check/:userId',
  requireAuth,
  requireRole('manager', 'admin'),
  async (req: AuthedRequest, res, next) => {
    try {
      const targetUser = await User.findOne({
        _id: req.params.userId,
        companyId: req.auth!.companyId,
      });
      if (!targetUser) throw notFound();

      await ensureMilestoneDefinitions(targetUser.companyId as any);
      const completed = await completeJourneyMilestone(targetUser, 'team-leader-check', new Date());

      res.json({
        ok: true,
        milestoneId: 'team-leader-check',
        completed: !!completed,
      });
    } catch (err) {
      next(err);
    }
  },
);
