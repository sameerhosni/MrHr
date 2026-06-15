import { env } from '../config/env.js';
import { Company } from '../models/Company.js';
import { DEFAULT_SHIFT_TEMPLATES, Shift } from '../models/Shift.js';
import { User } from '../models/User.js';

export const DEV_AUTH_BYPASS_EMAIL = env.DEV_AUTH_BYPASS_EMAIL.trim().toLowerCase();

export function isDevAuthBypassEnabled() {
  return env.NODE_ENV !== 'production' && DEV_AUTH_BYPASS_EMAIL.length > 0;
}

export function isDevAuthBypassEmail(email?: string | null) {
  return isDevAuthBypassEnabled() && email?.trim().toLowerCase() === DEV_AUTH_BYPASS_EMAIL;
}

export async function ensureDevAuthBypassUser(email = DEV_AUTH_BYPASS_EMAIL) {
  if (!isDevAuthBypassEmail(email)) return null;

  const normalizedEmail = email.trim().toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) return existing;

  let company = await Company.findOne().sort({ createdAt: 1 });
  if (!company) {
    company = await Company.create({
      name: 'Availo Dev',
      settings: { allowRemoteCheckIn: true, requireBiometric: false, defaultLocale: 'en' },
    });
  }

  const shiftCount = await Shift.countDocuments({ companyId: company._id, active: true });
  if (shiftCount === 0) {
    await Shift.insertMany(
      DEFAULT_SHIFT_TEMPLATES.map((shift) => ({
        ...shift,
        companyId: company!._id,
        timezone: company!.timezone,
        active: true,
      })),
    );
  }

  return User.create({
    companyId: company._id,
    name: 'Arunkumar Kola',
    email: normalizedEmail,
    role: 'admin',
    locale: 'en',
    gamification: { track: 'admin', milestonesCompleted: ['account_created', 'login_authentica'] },
    flags: { hasCheckedInOnce: false, hasCheckedOutOnce: false, hasAddedEmployeeOnce: false },
  });
}
