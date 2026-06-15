import mongoose from 'mongoose';

import { connectDb, disconnectDb } from '../config/db.js';
import { logger } from '../config/logger.js';
import { Company } from '../models/Company.js';
import { User } from '../models/User.js';
import { Shift } from '../models/Shift.js';
import { Attendance } from '../models/Attendance.js';
import { RequestModel } from '../models/Request.js';
import { Invite } from '../models/Invite.js';
import { Notification } from '../models/Notification.js';
import { Team } from '../models/Team.js';

const COMPANY_NAME = 'Availo Demo Co';

const employees = [
  { name: 'Noura Al-Otaibi', email: 'noura@availo.demo', role: 'manager' as const, team: 'sales' as const },
  { name: 'Omar Al-Qahtani', email: 'omar@availo.demo', role: 'manager' as const, team: 'operations' as const },
  { name: 'Mariam Hassan', email: 'mariam@availo.demo', role: 'manager' as const, team: 'hr' as const },
  { name: 'Yousef Al-Rashid', email: 'yousef@availo.demo', role: 'manager' as const, team: 'logistics' as const },
  { name: 'Ahmed Al-Saeed', email: 'ahmed@availo.demo', role: 'employee' as const, team: 'sales' as const },
  { name: 'Faisal Khan', email: 'faisal@availo.demo', role: 'employee' as const, team: 'operations' as const },
  { name: 'Diana Patel', email: 'diana@availo.demo', role: 'employee' as const, team: 'hr' as const },
  { name: 'Sara Al-Ghamdi', email: 'sara@availo.demo', role: 'employee' as const, team: 'logistics' as const },
];

const teams = [
  {
    name: 'المبيعات',
    nameEn: 'Sales',
    description: 'فريق المبيعات والمبيعات',
    color: '#3B82F6',
    order: 1,
  },
  {
    name: 'العمليات',
    nameEn: 'Operations',
    description: 'فريق العمليات واللوجستيكس',
    color: '#10B981',
    order: 2,
  },
  {
    name: 'الموارد البشرية',
    nameEn: 'HR',
    description: 'فريق الموارد البشرية والإدارية',
    color: '#F59E0B',
    order: 3,
  },
  {
    name: 'المستودعات',
    nameEn: 'Logistics',
    description: 'فريق المستودعات والتوصيل',
    color: '#EF4444',
    order: 4,
  },
];

import { DEFAULT_SHIFT_TEMPLATES } from '../models/Shift.js';
const shiftsSeed = DEFAULT_SHIFT_TEMPLATES;

async function reset() {
  logger.info('Wiping availo collections...');
  await Promise.all([
    Company.deleteMany({}),
    User.deleteMany({}),
    Shift.deleteMany({}),
    Attendance.deleteMany({}),
    RequestModel.deleteMany({}),
    Invite.deleteMany({}),
    Notification.deleteMany({}),
    Team.deleteMany({}),
  ]);
}

async function seed() {
  const company = await Company.create({
    name: COMPANY_NAME,
    timezone: 'Asia/Riyadh',
    workWeek: [0, 1, 2, 3, 4], // Sun..Thu (KSA)
    location: {
      label: 'Riyadh HQ',
      latitude: 24.7136,
      longitude: 46.6753,
      radiusMeters: 150,
    },
    settings: {
      allowRemoteCheckIn: false,
      requireBiometric: false,
      earlyCheckoutThresholdMinutes: 30,
      defaultLocale: 'ar',
    },
  });
  logger.info({ id: String(company._id) }, 'Company created');

  // Teams (create first to ensure they exist)
  const createdTeams = await Team.insertMany(
    teams.map((t) => ({ ...t, companyId: company._id, active: true })),
  );
  logger.info(`Created ${createdTeams.length} teams`);

  // Admin (workspace owner)
  const admin = await User.create({
    companyId: company._id,
    name: 'Khalid Al-Harbi',
    email: 'admin@availo.demo',
    role: 'admin',
    locale: 'ar',
    teamId: null, // Admin not assigned to a team
    gamification: {
      track: 'admin',
      balancePoints: 425,
      totalPoints: 425,
      streakDays: 5,
      badge: 'Bronze',
      milestonesCompleted: [
        'account_created',
        'login_authentica',
        'fingerprint_setup',
        'company_setup_completed',
        'first_employee_invited',
        'first_check_in',
      ],
    },
    flags: {
      hasCheckedInOnce: true,
      hasCheckedOutOnce: true,
      hasAddedEmployeeOnce: true,
    },
    biometrics: { fingerprintEnrolled: true },
  });
  logger.info('Admin created');

  // Team members
  const salesTeam = createdTeams[0] as any;
  const opsTeam = createdTeams[1] as any;
  const hrTeam = createdTeams[2] as any;
  const logisticsTeam = createdTeams[3] as any;
  const teamByKey = {
    sales: salesTeam,
    operations: opsTeam,
    hr: hrTeam,
    logistics: logisticsTeam,
  };

  const userDocs = await Promise.all(
    employees.map(async (e, i) => {
      const total = 50 + i * 35;
      const teamId = teamByKey[e.team]._id;

      return User.create({
        companyId: company._id,
        name: e.name,
        email: e.email,
        role: e.role,
        locale: 'ar',
        teamId,
        gamification: {
          track: e.role === 'manager' ? 'admin' : 'employee',
          balancePoints: total,
          totalPoints: total,
          streakDays: i,
          badge: total >= 100 ? 'Bronze' : 'Starter',
          milestonesCompleted:
            i === 0
              ? ['account_created', 'login_authentica']
              : ['account_created', 'login_authentica', 'fingerprint_setup', 'first_check_in'],
        },
        flags: {
          hasCheckedInOnce: i > 0,
          hasCheckedOutOnce: i > 1,
          hasAddedEmployeeOnce: false,
        },
      });
    }),
  );

  const userByEmail = new Map(userDocs.map((user) => [user.email, user]));
  await Promise.all([
    Team.updateOne({ _id: salesTeam._id }, { managerId: userByEmail.get('noura@availo.demo')!._id }),
    Team.updateOne({ _id: opsTeam._id }, { managerId: userByEmail.get('omar@availo.demo')!._id }),
    Team.updateOne({ _id: hrTeam._id }, { managerId: userByEmail.get('mariam@availo.demo')!._id }),
    Team.updateOne({ _id: logisticsTeam._id }, { managerId: userByEmail.get('yousef@availo.demo')!._id }),
  ]);
  logger.info('Assigned managers to teams');

  // Shifts
  const shifts = await Shift.insertMany(
    shiftsSeed.map((s) => ({
      ...s,
      companyId: company._id,
      timezone: 'Asia/Riyadh',
      active: true,
    })),
  );
  logger.info({ count: shifts.length }, 'Shifts created');

  // Some attendance: 2 active (still checked in), 2 completed today
  const morning = shifts[0]!;
  const now = new Date();
  const startToday = (h: number, m = 0) => {
    const d = new Date(now);
    d.setHours(h, m, 0, 0);
    return d;
  };

  await Attendance.create({
    companyId: company._id,
    userId: userByEmail.get('ahmed@availo.demo')!._id,
    shiftId: morning._id,
    checkInAt: startToday(9, 5),
    checkInBiometric: true,
    checkInLocation: { latitude: 17.4239, longitude: 78.4738 },
  });
  await Attendance.create({
    companyId: company._id,
    userId: userByEmail.get('faisal@availo.demo')!._id,
    shiftId: morning._id,
    checkInAt: startToday(9, 12),
    checkInBiometric: true,
    checkInLocation: { latitude: 17.4239, longitude: 78.4738 },
  });

  // Completed shifts (yesterday)
  const yesterday = (h: number, m = 0) => {
    const d = new Date(now);
    d.setDate(d.getDate() - 1);
    d.setHours(h, m, 0, 0);
    return d;
  };

  await Attendance.create({
    companyId: company._id,
    userId: userByEmail.get('diana@availo.demo')!._id,
    shiftId: morning._id,
    checkInAt: yesterday(9, 0),
    checkOutAt: yesterday(17, 5),
    durationMinutes: 8 * 60 + 5,
    onTime: true,
    checkInBiometric: true,
  });
  await Attendance.create({
    companyId: company._id,
    userId: userByEmail.get('sara@availo.demo')!._id,
    shiftId: morning._id,
    checkInAt: yesterday(9, 30),
    checkOutAt: yesterday(17, 0),
    durationMinutes: 7 * 60 + 30,
    onTime: false,
    checkInBiometric: true,
  });

  // Pending requests for approvals queue
  await RequestModel.create([
    {
      companyId: company._id,
      userId: userByEmail.get('ahmed@availo.demo')!._id,
      type: 'leave',
      status: 'pending',
      payload: {
        type: 'annual',
        startDate: '2026-05-04',
        endDate: '2026-05-07',
        reason: 'Family wedding',
      },
    },
    {
      companyId: company._id,
      userId: userByEmail.get('faisal@availo.demo')!._id,
      type: 'swap',
      status: 'pending',
      payload: {
        attendanceDate: '2026-05-02',
        swapWithUserId: String(userByEmail.get('diana@availo.demo')!._id),
        reason: 'Doctor appointment',
      },
    },
    {
      companyId: company._id,
      userId: userByEmail.get('diana@availo.demo')!._id,
      type: 'absence',
      status: 'pending',
      payload: { date: '2026-04-29', reason: 'Fever, will see doctor' },
    },
  ]);

  logger.info('--- Demo accounts (sign in by OTP) ---');
  logger.info(`  admin@availo.demo   (admin)`);
  for (const e of employees) logger.info(`  ${e.email.padEnd(22)} (${e.role})`);
  logger.info('Done.');
}

async function main() {
  await connectDb();
  await reset();
  await seed();
  await disconnectDb();
  await mongoose.connection.close();
  process.exit(0);
}

main().catch((err) => {
  logger.error(err, 'Seed failed');
  process.exit(1);
});
