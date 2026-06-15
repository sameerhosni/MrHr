import { Router } from 'express';
import { Types } from 'mongoose';
import { requireAuth, requireRole, type AuthedRequest } from '../middleware/auth.js';
import { Attendance } from '../models/Attendance.js';
import { User } from '../models/User.js';
import { Shift } from '../models/Shift.js';
import { ScheduledShift } from '../models/ScheduledShift.js';
import { PointsLedger } from '../models/PointsLedger.js';
import { badRequest } from '../lib/errors.js';
import { resolveAccessibleTeamIds } from '../lib/teamScope.js';

export const dashboardRouter = Router();

dashboardRouter.get('/me', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const todayKey = now.toISOString().slice(0, 10);

    const [user, pointsRows, activeAttendance, scheduledShifts] = await Promise.all([
      User.findById(req.auth!.sub).select({ defaultShiftId: 1, gamification: 1 }).lean(),
      PointsLedger.aggregate([
        {
          $match: {
            userId: new Types.ObjectId(req.auth!.sub),
            companyId: new Types.ObjectId(req.auth!.companyId),
            at: { $gte: monthStart },
            delta: { $gt: 0 },
          },
        },
        { $group: { _id: null, points: { $sum: '$delta' } } },
      ]),
      Attendance.findOne({ userId: req.auth!.sub, checkOutAt: null }).lean(),
      ScheduledShift.find({
        companyId: req.auth!.companyId,
        userId: req.auth!.sub,
        status: 'scheduled',
        date: { $gte: todayKey },
      })
        .sort({ date: 1, startTime: 1 })
        .limit(5)
        .lean(),
    ]);

    const defaultShift = user?.defaultShiftId
      ? await Shift.findOne({ _id: user.defaultShiftId, companyId: req.auth!.companyId, active: true }).lean()
      : await Shift.findOne({ companyId: req.auth!.companyId, active: true }).sort({ startTime: 1 }).lean();

    const activeShift = activeAttendance?.shiftId
      ? await Shift.findOne({ _id: activeAttendance.shiftId, companyId: req.auth!.companyId, active: true }).lean()
      : null;

    res.json({
      pointsThisMonth: pointsRows[0]?.points ?? user?.gamification?.totalPoints ?? 0,
      totalPoints: user?.gamification?.totalPoints ?? 0,
      defaultShift,
      activeShift,
      scheduledShifts,
    });
  } catch (err) {
    next(err);
  }
});

dashboardRouter.get(
  '/live',
  requireAuth,
  requireRole('manager', 'admin'),
  async (req: AuthedRequest, res, next) => {
    try {
      const companyId = req.auth!.companyId;
      const teamId = req.query.teamId as string | undefined;
      if (teamId && !Types.ObjectId.isValid(teamId)) throw badRequest('Invalid teamId');

      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      const accessibleTeamIds = await resolveAccessibleTeamIds(req.auth!, teamId);

      const userFilter: any = { companyId, role: { $ne: 'admin' } };
      if (accessibleTeamIds) userFilter.teamId = { $in: accessibleTeamIds };
      const teamUserIds = accessibleTeamIds
        ? await User.find(userFilter).distinct('_id')
        : null;
      const attendanceFilter = teamUserIds
        ? { companyId, userId: { $in: teamUserIds } }
        : { companyId };

      const [employeeCount, onTime, absent, active] = await Promise.all([
        User.countDocuments(userFilter),
        Attendance.countDocuments({ ...attendanceFilter, checkInAt: { $gte: todayStart }, onTime: true }),
        Attendance.countDocuments({ ...attendanceFilter, checkInAt: { $gte: todayStart }, onTime: false }),
        Attendance.countDocuments({ ...attendanceFilter, checkOutAt: null }),
      ]);

      const activeList = await Attendance.find({ ...attendanceFilter, checkOutAt: null })
        .populate('userId', 'name email teamId')
        .sort({ checkInAt: -1 })
        .limit(50);

      res.json({
        stats: { employeeCount, onTime, absent, active },
        activeList,
        filter: teamId ?? null,
      });
    } catch (err) {
      next(err);
    }
  },
);
