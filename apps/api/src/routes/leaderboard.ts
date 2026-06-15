import { Router } from 'express';
import { Types } from 'mongoose';
import { badgeForTotalPoints } from '@availo/shared';
import { requireAuth, type AuthedRequest } from '../middleware/auth.js';
import { PointsLedger } from '../models/PointsLedger.js';
import { User } from '../models/User.js';
import { Team } from '../models/Team.js';
import { badRequest } from '../lib/errors.js';
import { resolveAccessibleTeamIds } from '../lib/teamScope.js';

export const leaderboardRouter = Router();

type Period = 'week' | 'month' | 'all';
type View = 'individual' | 'team';

function periodStart(period: Period): Date | null {
  if (period === 'all') return null;
  const d = new Date();
  if (period === 'week') {
    // ISO week starts Monday but BRD §13.4 says weekly resets Monday 00:00 local
    const day = d.getDay(); // 0 = Sunday
    const diff = (day + 6) % 7; // 0 if Mon, 6 if Sun
    d.setDate(d.getDate() - diff);
    d.setHours(0, 0, 0, 0);
  } else {
    d.setDate(1);
    d.setHours(0, 0, 0, 0);
  }
  return d;
}

function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

leaderboardRouter.get('/', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const period = ((req.query.period as Period) ?? 'week') as Period;
    const view = ((req.query.view as View) ?? 'individual') as View;
    const teamId = req.query.teamId as string | undefined;
    if (teamId && !Types.ObjectId.isValid(teamId)) throw badRequest('Invalid teamId');

    const companyId = new Types.ObjectId(req.auth!.companyId);
    const requestedTeamObjectId = teamId ? new Types.ObjectId(teamId) : null;
    const accessibleTeamIds = ['admin', 'manager'].includes(req.auth!.role)
      ? await resolveAccessibleTeamIds(req.auth!, teamId)
      : requestedTeamObjectId
        ? [requestedTeamObjectId]
        : null;
    const teamMatch = accessibleTeamIds ? { $in: accessibleTeamIds } : null;
    const start = periodStart(period);
    const meId = req.auth!.sub;

    if (view === 'team') {
      const pipeline: any[] = [
        { $match: { companyId, ...(start ? { at: { $gte: start } } : {}) } },
        {
          $lookup: {
            from: 'users',
            localField: 'userId',
            foreignField: '_id',
            as: 'user',
          },
        },
        { $unwind: '$user' },
        { $match: { 'user.companyId': companyId, ...(teamMatch ? { 'user.teamId': teamMatch } : {}) } },
        {
          $group: {
            _id: '$user.teamId',
            totalDelta: { $sum: '$delta' },
            members: { $addToSet: '$userId' },
          },
        },
        {
          $lookup: {
            from: 'teams',
            localField: '_id',
            foreignField: '_id',
            as: 'team',
          },
        },
        { $unwind: { path: '$team', preserveNullAndEmptyArrays: true } },
        {
          $project: {
            _id: 0,
            teamId: { $cond: [{ $ifNull: ['$_id', false] }, { $toString: '$_id' }, null] },
            name: { $ifNull: ['$team.name', 'Not assigned team'] },
            nameEn: '$team.nameEn',
            color: { $ifNull: ['$team.color', '#8B5CF6'] },
            totalDelta: 1,
            memberCount: { $size: '$members' },
          },
        },
        { $addFields: { avgDelta: { $cond: [{ $gt: ['$memberCount', 0] }, { $divide: ['$totalDelta', '$memberCount'] }, 0] } } },
        { $sort: { avgDelta: -1 } },
        { $limit: 50 },
      ];
      const teams = await PointsLedger.aggregate(pipeline);
      return res.json({ period, view, teams });
    }

    // Individual view
    let rows: { userId: any; points: number }[] = [];

    if (start) {
      const pipeline: any[] = [
        { $match: { companyId, at: { $gte: start } } },
        {
          $lookup: {
            from: 'users',
            localField: 'userId',
            foreignField: '_id',
            as: 'user',
          },
        },
        { $unwind: '$user' },
        { $match: { 'user.companyId': companyId, ...(teamMatch ? { 'user.teamId': teamMatch } : {}) } },
        { $group: { _id: '$userId', points: { $sum: '$delta' } } },
        { $sort: { points: -1 } },
        { $limit: 50 },
      ];
      const aggregated = await PointsLedger.aggregate(pipeline);
      rows = aggregated.map((r: any) => ({ userId: r._id, points: r.points }));
    } else {
      const users = await User.find({ companyId, ...(teamMatch ? { teamId: teamMatch } : {}) })
        .sort({ 'gamification.totalPoints': -1 })
        .limit(50)
        .select({ _id: 1, name: 1, role: 1, teamId: 1, 'gamification.totalPoints': 1, 'gamification.streakDays': 1 })
        .lean();
      rows = users.map((u: any) => ({ userId: u._id, points: u.gamification?.totalPoints ?? 0 }));
    }

    const ids = rows.map((r) => r.userId);
    const users = await User.find({ _id: { $in: ids } })
      .select({ _id: 1, name: 1, role: 1, teamId: 1, 'gamification.streakDays': 1, 'gamification.badge': 1, 'gamification.totalPoints': 1 })
      .populate('teamId', 'name nameEn color')
      .lean();
    const byId = new Map(users.map((u: any) => [String(u._id), u]));

    let me: any = null;
    const ranked = rows
      .map((r, idx) => {
        const u: any = byId.get(String(r.userId));
        if (!u) return null;
        const isMe = String(u._id) === meId;
        const row = {
          rank: idx + 1,
          userId: String(u._id),
          // BRD §13.4: dignity rule - initials only on rows
          initials: initialsOf(u.name ?? ''),
          // Full name only revealed for the requesting user
          name: isMe ? u.name : null,
          role: u.role,
          streakDays: u.gamification?.streakDays ?? 0,
          badge: badgeForTotalPoints(u.gamification?.totalPoints ?? 0),
          points: r.points,
          team: u.teamId
            ? {
                id: String((u.teamId as any)._id),
                name: (u.teamId as any).name,
                nameEn: (u.teamId as any).nameEn,
                color: (u.teamId as any).color,
              }
            : null,
          isMe,
        };
        if (isMe) me = row;
        return row;
      })
      .filter(Boolean) as any[];

    const selectedTeam = requestedTeamObjectId
      ? await Team.findOne({ _id: requestedTeamObjectId, companyId }).select('_id name nameEn color').lean()
      : null;
    res.json({ period, view, teamId: teamId ?? null, team: selectedTeam, ranked, me, podium: ranked.slice(0, 3) });
  } catch (err) {
    next(err);
  }
});
