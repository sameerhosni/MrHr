import { Router } from 'express';
import { z } from 'zod';
import { validateBody } from '../middleware/validate.js';
import { requireAuth, requireRole, type AuthedRequest } from '../middleware/auth.js';
import { Team } from '../models/Team.js';
import { User } from '../models/User.js';
import { Attendance } from '../models/Attendance.js';
import { recordAudit } from '../services/audit.js';
import { notFound } from '../lib/errors.js';
import { resolveAccessibleTeamIds } from '../lib/teamScope.js';

export const teamsRouter = Router();

// Validation schemas
const CreateTeamSchema = z.object({
  name: z.string().min(1).max(50).trim(),
  nameEn: z.string().max(50).trim().optional(),
  description: z.string().max(200).trim().optional(),
  managerId: z.string().optional(),
  color: z.string().regex(/^#[0-9A-F]{6}$/).optional(),
  order: z.number().int().optional(),
});

const UpdateTeamSchema = z.object({
  name: z.string().min(1).max(50).trim().optional(),
  nameEn: z.string().max(50).trim().optional(),
  description: z.string().max(200).trim().optional(),
  managerId: z.string().optional(),
  color: z.string().regex(/^#[0-9A-F]{6}$/).optional(),
  order: z.number().int().optional(),
  active: z.boolean().optional(),
});

// GET /api/teams/managers - List assignable team managers
teamsRouter.get(
  '/managers',
  requireAuth,
  requireRole('manager', 'admin'),
  async (req: AuthedRequest, res, next) => {
    try {
      const managers = await User.find({
        companyId: req.auth!.companyId,
        role: { $in: ['manager', 'admin'] },
      })
        .select('_id name email role')
        .sort({ name: 1 })
        .lean();

      res.json({
        items: managers.map((manager: any) => ({
          id: String(manager._id),
          name: manager.name,
          email: manager.email,
          role: manager.role,
        })),
      });
    } catch (err) {
      next(err);
    }
  },
);

// GET /api/teams - List all teams (active + archived)
teamsRouter.get(
  '/',
  requireAuth,
  requireRole('manager', 'admin'),
  async (req: AuthedRequest, res, next) => {
    try {
      const { includeInactive = 'false' } = req.query;

      const filter: any = { companyId: req.auth!.companyId };
      if (includeInactive !== 'true') {
        filter.active = true;
      }
      const accessibleTeamIds = await resolveAccessibleTeamIds(req.auth!);
      if (accessibleTeamIds) {
        filter._id = { $in: accessibleTeamIds };
      }

      const teams = await Team.find(filter).sort({ order: 1 });
      // Populate member counts and manager info
      const teamsWithStats = await Promise.all(
        teams.map(async (team) => {
          const [memberCount, manager] = await Promise.all([
            User.countDocuments({ companyId: req.auth!.companyId, teamId: team._id }),
            team.managerId ? User.findById(team.managerId).select('_id name email') : null,
          ]);

          return {
            ...team.toObject(),
            memberCount,
            manager,
          };
        })
      );

      res.json({ items: teamsWithStats });
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/teams - Create new team (admin only)
teamsRouter.post(
  '/',
  requireAuth,
  requireRole('admin'),
  validateBody(CreateTeamSchema),
  async (req: AuthedRequest, res, next) => {
    try {
      const companyId = req.auth!.companyId;
      const body = req.body as any;

      // Check for duplicate team name within company
      const existingTeam = await Team.findOne({ companyId, name: body.name });
      if (existingTeam) {
        return res.status(400).json({ error: 'Team name already exists in your company' });
      }

      // Validate manager is in same company
      if (body.managerId) {
        const manager = await User.findOne({ _id: body.managerId, companyId });
        if (!manager || !['manager', 'admin'].includes(manager.role)) {
          return res.status(400).json({ error: 'Invalid team manager' });
        }
      }

      // Find max order for auto-assignment
      const maxOrder = await Team.findOne({ companyId }).sort('-order').limit(1);

      const team = await Team.create({
        companyId,
        name: body.name,
        nameEn: body.nameEn || '',
        description: body.description || '',
        managerId: body.managerId || null,
        color: body.color || '#3B82F6',
        order: body.order ?? (maxOrder?.order ?? 0) + 1,
      });

      await recordAudit({
        companyId,
        actorId: req.auth!.sub,
        action: 'team.created',
        targetType: 'Team',
        targetId: String(team._id),
        metadata: body,
        ip: req.ip,
      });

      res.status(201).json({ team });
    } catch (err) {
      next(err);
    }
  }
);

// PATCH /api/teams/:id - Update team (admin, team manager)
teamsRouter.patch(
  '/:id',
  requireAuth,
  requireRole('manager', 'admin'),
  validateBody(UpdateTeamSchema),
  async (req: AuthedRequest, res, next) => {
    try {
      const companyId = req.auth!.companyId;
      const teamId = req.params.id;
      const body = req.body as any;

      const team = await Team.findOne({ _id: teamId, companyId });
      if (!team) {
        throw notFound();
      }

      // Authorization check: only admin or team manager can update
      if (req.auth!.role !== 'admin' && team.managerId?.toString() !== req.auth!.sub) {
        return res.status(403).json({ error: 'You can only update teams you manage' });
      }

      // Check for duplicate name if name is being changed
      if (body.name && body.name !== team.name) {
        const existingTeam = await Team.findOne({ companyId, name: body.name, _id: { $ne: teamId } });
        if (existingTeam) {
          return res.status(400).json({ error: 'Team name already exists' });
        }
      }

      // Validate manager is in same company (if changing manager)
      if (body.managerId && body.managerId !== team.managerId?.toString()) {
        if (req.auth!.role !== 'admin') {
          return res.status(403).json({ error: 'Only admins can assign team managers' });
        }
        const manager = await User.findOne({ _id: body.managerId, companyId });
        if (!manager || !['manager', 'admin'].includes(manager.role)) {
          return res.status(400).json({ error: 'Invalid team manager' });
        }
      }

      // Build update object
      const updates: any = {};
      if (body.name !== undefined) updates.name = body.name;
      if (body.nameEn !== undefined) updates.nameEn = body.nameEn;
      if (body.description !== undefined) updates.description = body.description;
      if (body.managerId !== undefined && req.auth!.role === 'admin') updates.managerId = body.managerId || null;
      if (body.color !== undefined) updates.color = body.color;
      if (body.order !== undefined) updates.order = body.order;
      if (body.active !== undefined) updates.active = body.active;

      const updated = await Team.findByIdAndUpdate(teamId, updates, { new: true });

      await recordAudit({
        companyId,
        actorId: req.auth!.sub,
        action: 'team.updated',
        targetType: 'Team',
        targetId: teamId,
        metadata: { updates, previous: team.toObject() },
        ip: req.ip,
      });

      res.json({ team: updated });
    } catch (err) {
      next(err);
    }
  }
);

// DELETE /api/teams/:id - Archive team (admin only)
teamsRouter.delete(
  '/:id',
  requireAuth,
  requireRole('admin'),
  async (req: AuthedRequest, res, next) => {
    try {
      const companyId = req.auth!.companyId;
      const teamId = req.params.id;
      if (!teamId) throw notFound();

      const team = await Team.findOne({ _id: teamId, companyId });
      if (!team) {
        throw notFound();
      }

      // Check if team has active employees
      const activeEmployeeCount = await User.countDocuments({
        companyId,
        teamId,
        role: 'employee',
      });

      if (activeEmployeeCount > 0) {
        return res.status(400).json({
          error: `Cannot archive team. ${activeEmployeeCount} active member${activeEmployeeCount === 1 ? '' : 's'} belong${activeEmployeeCount === 1 ? 's' : ''} to this team. Reassign them first.`,
        });
      }

      // Soft delete by setting active = false
      team.active = false;
      await team.save();

      await recordAudit({
        companyId,
        actorId: req.auth!.sub,
        action: 'team.archived',
        targetType: 'Team',
        targetId: teamId,
        metadata: { memberCount: activeEmployeeCount },
        ip: req.ip,
      });

      res.json({ team });
    } catch (err) {
      next(err);
    }
  }
);

// Type for team member with attendance
interface TeamMember {
  id: string;
  name: string;
  email: string;
  phone: string | undefined;
  role: string;
  team: { id: string; name: string; nameEn: string | undefined; color: string } | undefined;
  checkedIn: string | null;
  checkOut: string | null;
  isOnShift: boolean;
  totalPoints: number;
  streakDays: number;
}

async function membersWithTodayAttendance(companyId: string, teamId: string): Promise<TeamMember[]> {
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const members = await User.find({ companyId, teamId })
    .populate('teamId', 'name nameEn color')
    .sort({ name: 1 });

  return Promise.all(
    members.map(async (member: any): Promise<TeamMember> => {
      const attendance = await Attendance.findOne({
        companyId,
        userId: member._id,
        checkInAt: { $gte: todayStart },
      }).sort({ checkInAt: -1 });

      return {
        id: String(member._id),
        name: member.name,
        email: member.email,
        phone: member.phone || undefined,
        role: member.role,
        team: member.teamId
          ? {
              id: String(member.teamId._id),
              name: member.teamId.name,
              nameEn: member.teamId.nameEn,
              color: member.teamId.color,
            }
          : undefined,
        checkedIn: attendance?.checkInAt?.toISOString() || null,
        checkOut: attendance?.checkOutAt?.toISOString() || null,
        isOnShift: Boolean(attendance && !attendance.checkOutAt),
        totalPoints: member.gamification?.totalPoints || 0,
        streakDays: member.gamification?.streakDays || 0,
      };
    }),
  );
}

// GET /api/teams/me - Current user's team and members
teamsRouter.get('/me', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const user = await User.findOne({ _id: req.auth!.sub, companyId: req.auth!.companyId });
    if (!user) throw notFound('User not found');
    if (!user.teamId) {
      return res.json({ team: null, members: [] });
    }

    const team = await Team.findOne({ _id: user.teamId, companyId: req.auth!.companyId })
      .populate('managerId', '_id name email')
      .lean();
    if (!team) {
      return res.json({ team: null, members: [] });
    }

    const members = await membersWithTodayAttendance(req.auth!.companyId, String(team._id));

    res.json({
      team: {
        id: String(team._id),
        name: team.name,
        nameEn: team.nameEn,
        description: team.description,
        manager: team.managerId
          ? {
              id: String((team.managerId as any)._id),
              name: (team.managerId as any).name,
              email: (team.managerId as any).email,
            }
          : null,
        color: team.color,
        active: team.active,
      },
      members,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/teams/:id/members - Get team members (manager + admin)
teamsRouter.get(
  '/:id/members',
  requireAuth,
  requireRole('manager', 'admin'),
  async (req: AuthedRequest, res, next) => {
    try {
      const companyId = req.auth!.companyId;
      const teamId = req.params.id;
      if (!teamId) throw notFound();

      const team = await Team.findOne({ _id: teamId, companyId });
      if (!team) {
        throw notFound();
      }

      // Authorization check: manager can only see their teams, admin can see all
      if (req.auth!.role === 'manager' && team.managerId?.toString() !== req.auth!.sub) {
        return res.status(403).json({ error: 'You can only view teams you manage' });
      }

      const membersWithAttendance = await membersWithTodayAttendance(companyId, teamId);

      res.json({
        team: {
          id: team._id,
          name: team.name,
          nameEn: team.nameEn,
          description: team.description,
          managerId: team.managerId,
          color: team.color,
          active: team.active,
        },
        members: membersWithAttendance,
      });
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/teams/stats - Aggregated stats by team (manager + admin)
teamsRouter.get(
  '/stats',
  requireAuth,
  requireRole('manager', 'admin'),
  async (req: AuthedRequest, res, next) => {
    try {
      const companyId = req.auth!.companyId;

      const accessibleTeamIds = await resolveAccessibleTeamIds(req.auth!);
      const teamFilter: any = { companyId, active: true };
      if (accessibleTeamIds) {
        teamFilter._id = { $in: accessibleTeamIds };
      }
      const teams = await Team.find(teamFilter).sort({ order: 1 });

      // Get today's start
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);

      // Build stats for each team
      const teamsWithStats = await Promise.all(
        teams.map(async (team) => {
          const members = await User.find({
            companyId,
            teamId: team._id,
            role: 'employee',
          })
            .select('_id name gamification.totalPoints gamification.streakDays')
            .lean();
          const memberIds = members.map((member: any) => member._id);
          const memberCount = members.length;

          // Count on-time today
          const onTimeCount = await Attendance.countDocuments({
            companyId,
            userId: { $in: memberIds },
            checkInAt: { $gte: todayStart },
            onTime: true,
          });

          // Count absent today
          const absentCount = await Attendance.countDocuments({
            companyId,
            userId: { $in: memberIds },
            checkInAt: { $gte: todayStart },
            onTime: false,
          });

          // Count active now
          const activeCount = await Attendance.countDocuments({
            companyId,
            userId: { $in: memberIds },
            checkOutAt: null,
          });

          // Get top performers (by total points)
          const topPerformers = [...members]
            .sort((a: any, b: any) => (b.gamification?.totalPoints ?? 0) - (a.gamification?.totalPoints ?? 0))
            .slice(0, 5);

          const totals = members.reduce(
            (acc: { points: number; streak: number }, member: any) => ({
              points: acc.points + (member.gamification?.totalPoints ?? 0),
              streak: acc.streak + (member.gamification?.streakDays ?? 0),
            }),
            { points: 0, streak: 0 },
          );

          return {
            teamId: String(team._id),
            name: team.name,
            nameEn: team.nameEn,
            color: team.color,
            memberCount,
            onTimeToday: onTimeCount,
            absentToday: absentCount,
            activeNow: activeCount,
            avgPoints: memberCount > 0 ? Math.round(totals.points / memberCount) : 0,
            streakAvg: memberCount > 0 ? Math.round((totals.streak / memberCount) * 10) / 10 : 0,
            topPerformers: topPerformers.map((u: any) => ({
              id: String(u._id),
              name: u.name,
              totalPoints: u.gamification?.totalPoints ?? 0,
              streakDays: u.gamification?.streakDays ?? 0,
            })),
          };
        })
      );

      res.json({ items: teamsWithStats });
    } catch (err) {
      next(err);
    }
  }
);
