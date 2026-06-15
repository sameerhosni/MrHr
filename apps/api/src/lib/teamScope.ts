import { Types } from 'mongoose';
import type { AccessPayload } from './tokens.js';
import { forbidden } from './errors.js';
import { Team } from '../models/Team.js';

export async function resolveAccessibleTeamIds(
  auth: AccessPayload,
  requestedTeamId?: string,
): Promise<Types.ObjectId[] | null> {
  const requested = requestedTeamId ? new Types.ObjectId(requestedTeamId) : null;
  if (auth.role === 'admin') return requested ? [requested] : null;

  const managedIds = await Team.find({ companyId: auth.companyId, managerId: auth.sub })
    .distinct('_id');
  const managedObjectIds = managedIds.map((id) => new Types.ObjectId(id));

  if (!requested) return managedObjectIds;
  if (!managedObjectIds.some((id) => id.equals(requested))) {
    throw forbidden('You can only access teams you manage');
  }
  return [requested];
}

