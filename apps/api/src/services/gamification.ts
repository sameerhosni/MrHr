import {
  badgeForTotalPoints,
  journeyForTrack,
  MILESTONE_LABEL,
  MILESTONE_POINTS,
  POPUP_MILESTONES,
  DAILY_TOTAL_POINTS_CAP,
  type JourneyTrack,
  type MilestoneKey,
} from '@availo/shared';
import { User } from '../models/User.js';
import { PointsLedger } from '../models/PointsLedger.js';
import { Attendance } from '../models/Attendance.js';

export type MilestoneAward = {
  key: MilestoneKey;
  label: string;
  points: number;
  alreadyCompleted: boolean;
  popup: boolean;
  capReached?: boolean;
};

function isSameDay(a: Date | null | undefined, b: Date) {
  if (!a) return false;
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export async function awardMilestone(userId: string, key: MilestoneKey): Promise<MilestoneAward> {
  const user = await User.findById(userId);
  if (!user) throw new Error('User not found');

  const g = user.gamification!;
  const already = g.milestonesCompleted!.includes(key);
  if (already) {
    return {
      key,
      label: MILESTONE_LABEL[key],
      points: 0,
      alreadyCompleted: true,
      popup: false,
    };
  }

  const points = MILESTONE_POINTS[key];

  // Daily cap (anti-gaming, BRD Appendix E.4)
  const today = new Date();
  if (!isSameDay(g.todayAttendanceDate, today)) {
    g.todayAttendancePoints = 0;
    g.todayAttendanceDate = today;
  }
  const wouldExceedDailyCap =
    (g.todayAttendancePoints ?? 0) + points > DAILY_TOTAL_POINTS_CAP;

  const grant = wouldExceedDailyCap ? Math.max(0, DAILY_TOTAL_POINTS_CAP - (g.todayAttendancePoints ?? 0)) : points;

  g.milestonesCompleted!.push(key);
  g.balancePoints = (g.balancePoints ?? 0) + grant;
  g.totalPoints = (g.totalPoints ?? 0) + grant;
  g.todayAttendancePoints = (g.todayAttendancePoints ?? 0) + grant;
  g.badge = badgeForTotalPoints(g.totalPoints ?? 0);
  await user.save();

  if (grant > 0) {
    await PointsLedger.create({
      companyId: user.companyId,
      userId: user._id,
      eventType: key,
      delta: grant,
      balanceAfter: g.balancePoints,
      totalAfter: g.totalPoints,
    }).catch(() => null);
  }

  return {
    key,
    label: MILESTONE_LABEL[key],
    points: grant,
    alreadyCompleted: false,
    popup: POPUP_MILESTONES.includes(key),
    capReached: wouldExceedDailyCap,
  };
}

export async function awardOnTimeCheckIn(userId: string) {
  return awardMilestone(userId, 'on_time_checkin').catch(() => null);
}

export async function awardShiftCompleted(userId: string) {
  return awardMilestone(userId, 'full_shift_completed').catch(() => null);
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

function monthWindowFor(date: Date, timeZone: string) {
  const parts = zonedDateParts(date, timeZone);
  const nextMonth = parts.month === 12 ? 1 : parts.month + 1;
  const nextYear = parts.month === 12 ? parts.year + 1 : parts.year;
  return {
    monthKey: `${parts.year}-${String(parts.month).padStart(2, '0')}`,
    start: localDateTimeToUtc({ year: parts.year, month: parts.month, day: 1, hour: 0, minute: 0, second: 0 }, timeZone),
    end: localDateTimeToUtc({ year: nextYear, month: nextMonth, day: 1, hour: 0, minute: 0, second: 0 }, timeZone),
  };
}

export async function awardTeamPlayerIfEligible({
  userId,
  companyId,
  checkOutAt,
  timeZone = 'Asia/Riyadh',
  minimumDurationMinutes = 30,
}: {
  userId: string;
  companyId: string;
  checkOutAt: Date;
  timeZone?: string;
  minimumDurationMinutes?: number;
}): Promise<MilestoneAward | null> {
  const { monthKey, start, end } = monthWindowFor(checkOutAt, timeZone);
  const relatedEntity = `team_player:${monthKey}`;

  const alreadyAwardedThisMonth = await PointsLedger.exists({
    userId,
    eventType: 'team_player',
    relatedEntity,
  });
  if (alreadyAwardedThisMonth) return null;

  const validCompletedShiftCount = await Attendance.countDocuments({
    userId,
    companyId,
    checkInAt: { $ne: null },
    checkOutAt: { $gte: start, $lt: end },
    flagged: { $ne: true },
    durationMinutes: { $gte: minimumDurationMinutes },
  });
  if (validCompletedShiftCount < 10) return null;

  const user = await User.findById(userId);
  if (!user) return null;

  const g = user.gamification!;
  const points = MILESTONE_POINTS.team_player;
  const today = new Date();
  if (!isSameDay(g.todayAttendanceDate, today)) {
    g.todayAttendancePoints = 0;
    g.todayAttendanceDate = today;
  }
  const wouldExceedDailyCap = (g.todayAttendancePoints ?? 0) + points > DAILY_TOTAL_POINTS_CAP;
  const grant = wouldExceedDailyCap ? Math.max(0, DAILY_TOTAL_POINTS_CAP - (g.todayAttendancePoints ?? 0)) : points;

  if (!g.milestonesCompleted!.includes('team_player')) {
    g.milestonesCompleted!.push('team_player');
  }
  g.balancePoints = (g.balancePoints ?? 0) + grant;
  g.totalPoints = (g.totalPoints ?? 0) + grant;
  g.todayAttendancePoints = (g.todayAttendancePoints ?? 0) + grant;
  g.badge = badgeForTotalPoints(g.totalPoints ?? 0);
  await user.save();

  await PointsLedger.create({
    companyId,
    userId: user._id,
    eventType: 'team_player',
    delta: grant,
    balanceAfter: g.balancePoints,
    totalAfter: g.totalPoints,
    relatedEntity,
  }).catch(() => null);

  return {
    key: 'team_player',
    label: MILESTONE_LABEL.team_player,
    points: grant,
    alreadyCompleted: false,
    popup: POPUP_MILESTONES.includes('team_player'),
    capReached: wouldExceedDailyCap,
  };
}

export async function awardFirstEmployeeJoinedIfEligible(inviterId: string) {
  const inviter = await User.findOne({
    _id: inviterId,
    'gamification.milestonesCompleted': { $ne: 'first_employee_invited' },
  });
  if (!inviter) return null;

  const award = await awardMilestone(inviterId, 'first_employee_invited').catch(() => null);
  if (award) {
    inviter.flags!.hasAddedEmployeeOnce = true;
    await inviter.save();
  }
  return award;
}

export async function awardAddTeamMembersIfEligible(companyId: string) {
  const activeTeamMemberCount = await User.countDocuments({
    companyId,
    role: { $ne: 'admin' },
  });

  if (activeTeamMemberCount < 10) return [];

  const admins = await User.find({
    companyId,
    role: 'admin',
    'gamification.milestonesCompleted': { $ne: 'add_team_members' },
  }).select({ _id: 1 });

  const awards = await Promise.all(
    admins.map((admin) => awardMilestone(String(admin._id), 'add_team_members').catch(() => null)),
  );
  return awards.filter(Boolean);
}

export async function bumpStreakIfNeeded(userId: string, checkInAt: Date) {
  const user = await User.findById(userId);
  if (!user) return null;
  const g = user.gamification!;
  const last = g.lastStreakDate;
  const dayKey = (d: Date) => Math.floor(d.getTime() / 86_400_000);

  if (!last) {
    g.streakDays = 1;
  } else {
    const diff = dayKey(checkInAt) - dayKey(last);
    if (diff === 0) {
      // already counted today
    } else if (diff === 1) {
      g.streakDays = (g.streakDays ?? 0) + 1;
    } else {
      g.streakDays = 1;
    }
  }
  g.lastStreakDate = checkInAt;
  await user.save();

  // Auto-award streak milestones (BRD §FR-E.03 + §13.4 — celebrate at 3/5/10/20/30).
  const days = g.streakDays ?? 0;
  const STREAK_MILESTONES: Record<number, MilestoneKey> = {
    3: 'three_day_streak',
    5: 'five_day_streak',
    10: 'ten_day_streak',
    20: 'twenty_day_streak',
    30: 'thirty_day_streak',
  };
  const award = STREAK_MILESTONES[days];
  let streakAward: MilestoneAward | null = null;
  if (award) {
    streakAward = await awardMilestone(userId, award).catch(() => null);
  }

  return { days: g.streakDays, streakAward };
}

export async function checkFullSecurityUnlocked(userId: string): Promise<MilestoneAward | null> {
  const user = await User.findById(userId);
  if (!user) return null;
  const b = user.biometrics!;
  if (b.fingerprintEnrolled && b.faceEnrolled && b.voiceEnrolled) {
    return awardMilestone(userId, 'full_security_unlocked');
  }
  return null;
}

export function journeyForUser(track: JourneyTrack) {
  const keys = journeyForTrack(track);
  return keys.map((k) => ({ key: k, label: MILESTONE_LABEL[k], points: MILESTONE_POINTS[k] }));
}
