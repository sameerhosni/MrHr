export type MilestoneSection = 'Setup' | 'First Check-in' | 'Growth';

export interface MilestoneDef {
  id: string;
  section: MilestoneSection;
  title: string;
  description: string;
  icon: string;
  points: number;
  route: string | null;
  prereqs: string[];
  autoCompleted: boolean;
  optional?: boolean;
  repeatable?: boolean;
}

export const MILESTONE_DEFS: MilestoneDef[] = [
  {
    id: 'account-created',
    section: 'Setup',
    title: 'Account Creation',
    description: 'Welcome screen + Authentica email & OTP signup',
    icon: 'account-check',
    points: 25,
    route: null,
    prereqs: [],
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
    prereqs: ['check-out'],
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
    autoCompleted: false,
  },
];

export function getMilestoneStatus(
  def: MilestoneDef,
  completed: Record<string, string>
): 'completed' | 'active' | 'locked' {
  if (completed[def.id]) return 'completed';
  const prereqsMet = def.prereqs.every(p => !!completed[p]);
  return prereqsMet ? 'active' : 'locked';
}

export function getActiveMilestone(completed: Record<string, string>): MilestoneDef | null {
  return MILESTONE_DEFS.find(d => getMilestoneStatus(d, completed) === 'active') ?? null;
}

export function getTotalPoints(completed: Record<string, string>): number {
  return MILESTONE_DEFS.filter(d => completed[d.id]).reduce((sum, d) => sum + d.points, 0);
}
