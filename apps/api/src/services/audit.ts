import { createHash } from 'node:crypto';
import { AuditEvent } from '../models/AuditEvent.js';
import { logger } from '../config/logger.js';

export type AuditInput = {
  companyId: string;
  actorId?: string | null;
  action: string;
  targetType?: string;
  targetId?: string;
  metadata?: Record<string, unknown>;
  ip?: string;
  deviceId?: string;
};

function hashEvent(prevHash: string | null, payload: Record<string, unknown>): string {
  const h = createHash('sha256');
  h.update(prevHash ?? '');
  h.update('|');
  h.update(JSON.stringify(payload));
  return h.digest('hex');
}

/**
 * Append an event to the per-company audit chain.
 * Each event's `hash` = sha256(prevHash + canonical(payload)).
 * BRD §19.4 — tamper-evident, never overwritten, retained 7 years (storage policy).
 */
export async function recordAudit(input: AuditInput): Promise<void> {
  try {
    const last = await AuditEvent.findOne({ companyId: input.companyId })
      .sort({ seq: -1 })
      .select({ seq: 1, hash: 1 })
      .lean();

    const seq = (last?.seq ?? 0) + 1;
    const prevHash = last?.hash ?? null;
    const at = new Date();

    const payload = {
      seq,
      companyId: input.companyId,
      actorId: input.actorId ?? null,
      action: input.action,
      targetType: input.targetType ?? null,
      targetId: input.targetId ?? null,
      metadata: input.metadata ?? {},
      at: at.toISOString(),
    };

    const hash = hashEvent(prevHash, payload);

    await AuditEvent.create({
      ...input,
      at,
      seq,
      prevHash,
      hash,
    });
  } catch (err) {
    logger.error({ err }, 'audit.record failed (non-blocking)');
  }
}

/**
 * Verify the integrity of a company's audit chain.
 * Returns { valid, brokenAtSeq } — if broken, every event from that seq onward
 * is unverifiable and should be flagged for investigation.
 */
export async function verifyAuditChain(companyId: string): Promise<{ valid: boolean; brokenAtSeq: number | null; total: number }> {
  const events = await AuditEvent.find({ companyId }).sort({ seq: 1 }).lean();
  let prev: string | null = null;
  for (const e of events) {
    const expected = hashEvent(prev, {
      seq: e.seq,
      companyId: String(e.companyId),
      actorId: e.actorId ? String(e.actorId) : null,
      action: e.action,
      targetType: e.targetType ?? null,
      targetId: e.targetId ? String(e.targetId) : null,
      metadata: e.metadata ?? {},
      at: e.at instanceof Date ? e.at.toISOString() : new Date(e.at as any).toISOString(),
    });
    if (expected !== e.hash || (e.prevHash ?? null) !== prev) {
      return { valid: false, brokenAtSeq: e.seq, total: events.length };
    }
    prev = e.hash;
  }
  return { valid: true, brokenAtSeq: null, total: events.length };
}
