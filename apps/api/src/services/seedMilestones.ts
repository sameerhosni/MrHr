import { MilestoneDefinition } from '../models/MilestoneDefinition.js';
import type { Types } from 'mongoose';

// Seed milestone definitions for a company
export async function seedMilestoneDefinitions(companyId: Types.ObjectId) {
  const definitions = [
    {
      companyId,
      id: 'account-created',
      section: 'Setup',
      title: 'Account Creation',
      description: 'Welcome screen + Authentica email & OTP signup',
      icon: 'account-check',
      points: 25,
      route: null,
      prereqs: [],
      autoCompleted: true,
      optional: false,
      repeatable: false,
      active: true,
      order: 1,
    },
    {
      companyId,
      id: 'login',
      section: 'Setup',
      title: 'Login',
      description: 'Session created after successful OTP authentication',
      icon: 'shield-lock',
      points: 25,
      route: null,
      prereqs: ['account-created'],
      autoCompleted: true,
      optional: false,
      repeatable: false,
      active: true,
      order: 2,
    },
    {
      companyId,
      id: 'biometrics',
      section: 'Setup',
      title: 'Biometrics',
      description: 'Enroll fingerprint (mandatory) + optional face & voice',
      icon: 'fingerprint',
      points: 50,
      route: '/biometric-setup',
      prereqs: ['login'],
      autoCompleted: false,
      optional: false,
      repeatable: false,
      active: true,
      order: 3,
    },
    {
      companyId,
      id: 'location-access',
      section: 'First Check-in',
      title: 'Location Access',
      description: 'Verify location via BEACON device or GPS',
      icon: 'map-marker',
      points: 25,
      route: null,
      prereqs: ['biometrics'],
      autoCompleted: true,
      optional: false,
      repeatable: false,
      active: true,
      order: 4,
    },
    {
      companyId,
      id: 'check-in',
      section: 'First Check-in',
      title: 'Check-In',
      description: 'Start shift with biometric + location verification',
      icon: 'map-clock',
      points: 100,
      route: 'checkin',
      prereqs: ['location-access'],
      autoCompleted: false,
      optional: false,
      repeatable: false,
      active: true,
      order: 5,
    },
    {
      companyId,
      id: 'check-out',
      section: 'Growth',
      title: 'Check-Out',
      description: 'End shift with confirmation and time summary',
      icon: 'logout',
      points: 0,
      route: null,
      prereqs: ['check-in'],
      autoCompleted: true,
      optional: false,
      repeatable: false,
      active: true,
      order: 6,
    },
    {
      companyId,
      id: 'enhance-security',
      section: 'Growth',
      title: 'Enhance Security',
      description: 'Enroll additional biometrics (face & voice) for stronger verification',
      icon: 'shield-star',
      points: 50,
      route: '/enhance-security',
      prereqs: ['check-out'],
      autoCompleted: false,
      optional: false,
      repeatable: false,
      active: true,
      order: 7,
    },
    {
      companyId,
      id: 'adding-members',
      section: 'Growth',
      title: 'Adding Members',
      description: 'Manager invites or adds team members to the workspace',
      icon: 'account-multiple-plus',
      points: 75,
      route: '/invite-members-choice',
      prereqs: [],
      autoCompleted: false,
      optional: false,
      repeatable: false,
      active: true,
      order: 8,
    },
    {
      companyId,
      id: 'exchange-points',
      section: 'Growth',
      title: 'Exchange Your Points',
      description: 'Redeem your points for available rewards delivered by email',
      icon: 'gift',
      points: 0,
      route: '/exchange-points',
      prereqs: ['check-out'],
      autoCompleted: false,
      optional: false,
      repeatable: false,
      active: true,
      order: 9,
    },
  ];

  const activeIds = definitions.map((def) => def.id);
  await MilestoneDefinition.updateMany(
    { companyId, id: { $nin: activeIds } },
    { $set: { active: false } },
  );

  for (const def of definitions) {
    await MilestoneDefinition.findOneAndUpdate(
      { companyId, id: def.id },
      def,
      { upsert: true, new: true }
    );
  }

  return definitions.length;
}

// Get or create milestone definitions for a company
export async function ensureMilestoneDefinitions(companyId: Types.ObjectId) {
  return await seedMilestoneDefinitions(companyId);
}
