import { z } from 'zod';

// ---------- Journey tracks ----------
export const JourneyTrackSchema = z.enum(['admin', 'employee']);
export type JourneyTrack = z.infer<typeof JourneyTrackSchema>;

// ---------- Milestones ----------
export const MilestoneKeySchema = z.enum([
  // shared
  'account_created',
  'login',
  'biometrics',
  'location_access',
  'check_in',
  'check_out',
  'dashboard',
  'enhance_security',
  'adding_members',
  'exchange_points',
  'first_challenge',
  'team_leader_check',
  'login_authentica',
  'fingerprint_setup',
  'face_setup',
  'voice_setup',
  'full_security_unlocked',
  'biometric_pro',
  'first_check_in',
  'on_time_checkin',
  'on_time_checkout',
  'full_shift_completed',
  'three_day_streak',
  'five_day_streak',
  'ten_day_streak',
  'twenty_day_streak',
  'thirty_day_streak',
  'team_player',
  'points_master',
  'referral_success',
  // admin-only
  'company_setup_completed',
  'first_employee_invited',
  'add_team_members',
  'connect_beacon',
  'first_team_report',
  'weekly_digest_setup',
  // legacy alias kept for existing data
  'first_check_out',
  'first_add_employee',
  'seven_day_streak',
  'on_time_week',
  'perfect_month',
  'location_setup',
]);
export type MilestoneKey = z.infer<typeof MilestoneKeySchema>;

export const MILESTONE_POINTS: Record<MilestoneKey, number> = {
  // shared
  account_created: 25,
  login: 25,
  biometrics: 50,
  location_access: 25,
  check_in: 100,
  check_out: 0,
  dashboard: 0,
  enhance_security: 50,
  adding_members: 75,
  exchange_points: 0,
  first_challenge: 10,
  team_leader_check: 10,
  login_authentica: 25,
  fingerprint_setup: 50,
  face_setup: 25,
  voice_setup: 25,
  full_security_unlocked: 30,
  biometric_pro: 75,
  first_check_in: 100,
  on_time_checkin: 10,
  on_time_checkout: 5,
  full_shift_completed: 20,
  three_day_streak: 30,
  five_day_streak: 150,
  ten_day_streak: 250,
  twenty_day_streak: 400,
  thirty_day_streak: 750, // BRD §13.4 — "Streak Champion" badge milestone
  team_player: 200,
  points_master: 300,
  referral_success: 100,
  // admin-only
  company_setup_completed: 75,
  first_employee_invited: 50,
  add_team_members: 75,
  connect_beacon: 100,
  first_team_report: 150,
  weekly_digest_setup: 50,
  // legacy journey completion marker; Appendix E does not award points for first checkout.
  first_check_out: 0,
  first_add_employee: 30,
  seven_day_streak: 75,
  on_time_week: 100,
  perfect_month: 250,
  location_setup: 25,
};

export const MILESTONE_LABEL: Record<MilestoneKey, string> = {
  account_created: 'Account Creation',
  login: 'Login',
  biometrics: 'Biometrics',
  location_access: 'Location Access',
  check_in: 'Check-In',
  check_out: 'Check-Out',
  dashboard: 'Dashboard',
  enhance_security: 'Enhance Security',
  adding_members: 'Adding Members',
  exchange_points: 'Exchange Your Points',
  first_challenge: 'Exchange Your Points',
  team_leader_check: 'Team Leader Check',
  login_authentica: 'Login',
  fingerprint_setup: 'Biometrics',
  face_setup: 'Face Registered',
  voice_setup: 'Voice Registered',
  full_security_unlocked: 'Enhance Security',
  biometric_pro: 'Enhance Security',
  first_check_in: 'Check-In',
  on_time_checkin: 'On-Time Check-In',
  on_time_checkout: 'On-Time Check-Out',
  full_shift_completed: 'Full Shift Completed',
  three_day_streak: 'Your First Challenge',
  five_day_streak: 'Your First Challenge',
  ten_day_streak: 'Your First Challenge',
  twenty_day_streak: 'Your First Challenge',
  thirty_day_streak: 'Your First Challenge',
  team_player: 'Your First Challenge',
  points_master: 'Your First Challenge',
  referral_success: 'Referral Joined',
  company_setup_completed: 'Company Setup',
  first_employee_invited: 'Adding Members',
  add_team_members: 'Adding Members',
  connect_beacon: 'Location Access',
  first_team_report: 'First Team Report',
  weekly_digest_setup: 'Your First Challenge',
  first_check_out: 'Check-Out',
  first_add_employee: 'Adding Members',
  seven_day_streak: 'Your First Challenge',
  on_time_week: 'Perfect Week',
  perfect_month: 'Perfect Month',
  location_setup: 'Location Access',
};

// Pop-up only on these (BRD §FR-E.05: "no more than 1 per 24h")
export const POPUP_MILESTONES: MilestoneKey[] = [
  'first_check_in',
  'full_security_unlocked',
  'three_day_streak',
  'five_day_streak',
  'ten_day_streak',
  'twenty_day_streak',
  'thirty_day_streak',
  'team_player',
  'points_master',
  'first_employee_invited',
  'connect_beacon',
];

// Daily-cap rules (BRD Appendix E "Anti-Gaming")
export const DAILY_ATTENDANCE_POINTS_CAP = 80;
export const DAILY_TOTAL_POINTS_CAP = 300;

// ---------- Journey tracks (BRD §FR-E.01) ----------
export const ADMIN_JOURNEY: MilestoneKey[] = [
  'account_created',
  'login',
  'biometrics',
  'location_access',
  'check_in',
  'check_out',
  'enhance_security',
  'adding_members',
  'exchange_points',
];

export const EMPLOYEE_JOURNEY: MilestoneKey[] = [
  'account_created',
  'login',
  'biometrics',
  'location_access',
  'check_in',
  'check_out',
  'enhance_security',
  'exchange_points',
];

export function journeyForTrack(track: JourneyTrack): MilestoneKey[] {
  return track === 'admin' ? ADMIN_JOURNEY : EMPLOYEE_JOURNEY;
}

// ---------- Badges (5 tiers per BRD Appendix E.3) ----------
export const BADGES = ['Starter', 'Bronze', 'Silver', 'Gold', 'Platinum'] as const;
export type Badge = (typeof BADGES)[number];

export const BADGE_THRESHOLDS: Record<Badge, number> = {
  Starter: 0,
  Bronze: 100,
  Silver: 500,
  Gold: 1500,
  Platinum: 5000,
};

export function badgeForTotalPoints(total: number): Badge {
  let current: Badge = 'Starter';
  for (const b of BADGES) if (total >= BADGE_THRESHOLDS[b]) current = b;
  return current;
}

// ---------- Surface state ----------
export const GamificationStateSchema = z.object({
  balancePoints: z.number().int().nonnegative(),
  totalPoints: z.number().int().nonnegative(),
  streakDays: z.number().int().nonnegative(),
  badge: z.enum(BADGES),
  track: JourneyTrackSchema,
  milestonesCompleted: z.array(MilestoneKeySchema),
  totalMilestones: z.number().int().positive(),
});
export type GamificationState = z.infer<typeof GamificationStateSchema>;
