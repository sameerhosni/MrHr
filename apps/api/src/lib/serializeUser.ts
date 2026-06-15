import { ADMIN_JOURNEY, EMPLOYEE_JOURNEY, badgeForTotalPoints } from '@availo/shared';
import { Attendance } from '../models/Attendance.js';

/**
 * Single source of truth for the AuthUser DTO returned to clients.
 * Mirrors `AuthUserSchema` in `@availo/shared`.
 */
export async function serializeAuthUser(u: any) {
  const b = u.biometrics ?? {};
  const g = u.gamification ?? {};
  const f = u.flags ?? {};
  const track = (g.track ?? (u.role === 'admin' ? 'admin' : 'employee')) as 'admin' | 'employee';
  const totalMilestones = track === 'admin' ? ADMIN_JOURNEY.length : EMPLOYEE_JOURNEY.length;

  // Build biometrics array from enrolled types
  const biometrics: string[] = [];
  if (b.fingerprintEnrolled) biometrics.push('fingerprint');
  if (b.faceEnrolled) biometrics.push('face_id');
  if (b.voiceEnrolled) biometrics.push('voice');

  // Count total check-ins for this user
  const checkInCount = await Attendance.countDocuments({ userId: u._id });

  return {
    id: String(u._id),
    name: u.name,
    email: u.email,
    role: u.role,
    companyId: String(u.companyId),
    hasBiometric: !!(b.fingerprintEnrolled || b.faceEnrolled || b.voiceEnrolled),
    biometrics,
    biometricPrivacyAccepted: !!b.privacyAcceptedVersion,
    biometricPrivacyVersion: b.privacyAcceptedVersion ?? null,
    dismissedBoostSecurityPrompt: !!f.dismissedBoostSecurityPrompt,
    hasCheckedOutOnce: !!f.hasCheckedOutOnce,
    checkInCount,
    balancePoints: g.balancePoints ?? 0,
    totalPoints: g.totalPoints ?? 0,
    streakDays: g.streakDays ?? 0,
    badge: badgeForTotalPoints(g.totalPoints ?? 0),
    track,
    milestonesCompleted: g.milestonesCompleted ?? [],
    totalMilestones,
  };
}
