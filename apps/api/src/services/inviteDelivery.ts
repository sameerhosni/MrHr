import type { HydratedDocument } from 'mongoose';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { Invite, type InviteDoc } from '../models/Invite.js';
import { enqueueNotification } from './notifications.js';

type InviteLike = HydratedDocument<InviteDoc>;

const INVITE_EMAIL_SUBJECT = 'You are invited to join WorkForce';
const INVITE_DRAIN_LIMIT = 50;
const INVITE_DRAIN_INTERVAL_MS = 60_000;
let schedulerStarted = false;
let drainRunning = false;

function generateInviteEmail(role: string): string {
  const inviteUrl = `${env.APP_URL}/login`;
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>You're Invited to Join WorkForce</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%); padding: 30px; border-radius: 12px 12px 0 0; text-align: center; }
        .header h1 { color: white; margin: 0; font-size: 24px; font-weight: 700; }
        .content { background: white; padding: 40px; border-radius: 0 0 12px 12px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1); }
        .content p { margin: 0 0 20px; }
        .button { display: inline-block; background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%); color: white; padding: 14px 32px; border-radius: 8px; text-decoration: none; font-weight: 600; margin: 20px 0; }
        .button:hover { opacity: 0.9; }
        .footer { text-align: center; padding: 20px; color: #666; font-size: 14px; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>You're Invited!</h1>
        </div>
        <div class="content">
          <p>Hello,</p>
          <p>You've been invited to join <strong>WorkForce</strong> as a <strong>${role}</strong>.</p>
          <p>Click the button below and sign in with your invited email address using the one-time code.</p>
          <a href="${inviteUrl}" class="button">Sign In to Accept Invitation</a>
          <p>If you didn't expect this invitation, you can safely ignore this email.</p>
        </div>
        <div class="footer">
          <p>WorkForce - Attendance Management</p>
        </div>
      </div>
    </body>
    </html>
  `.trim();
}

export async function sendInviteEmail(invite: InviteLike) {
  if (!invite.email) return null;
  if (invite.sentAt) return null;

  await enqueueNotification({
    companyId: String(invite.companyId),
    channel: 'email',
    toEmail: invite.email,
    subject: INVITE_EMAIL_SUBJECT,
    body: generateInviteEmail(invite.role),
    kind: 'invite_created',
    relatedType: 'Invite',
    relatedId: String(invite._id),
    metadata: { inviteId: String(invite._id), toEmail: invite.email, role: invite.role },
    awaitDelivery: true,
  });

  invite.set({ sentAt: new Date() });
  await invite.save();
  return invite;
}

export async function drainDueInviteEmails() {
  if (drainRunning) return { processed: 0, sent: 0, skipped: true };
  drainRunning = true;

  try {
    const dueInvites = await Invite.find({
      email: { $exists: true, $ne: null },
      sentAt: null,
      acceptedAt: null,
      $or: [{ scheduledFor: null }, { scheduledFor: { $lte: new Date() } }],
    })
      .sort({ scheduledFor: 1, createdAt: 1 })
      .limit(INVITE_DRAIN_LIMIT);

    let sent = 0;
    for (const invite of dueInvites) {
      try {
        const delivered = await sendInviteEmail(invite as InviteLike);
        if (delivered) sent += 1;
      } catch (err) {
        logger.error({ err, inviteId: String(invite._id), email: invite.email }, '[invite] failed to send invite email');
      }
    }

    if (dueInvites.length > 0) {
      logger.info({ processed: dueInvites.length, sent }, '[invite] due invite email drain completed');
    }
    return { processed: dueInvites.length, sent, skipped: false };
  } finally {
    drainRunning = false;
  }
}

export function startInviteEmailScheduler() {
  if (schedulerStarted) return;
  schedulerStarted = true;

  drainDueInviteEmails().catch((err) => logger.error({ err }, '[invite] initial email drain failed'));
  const interval = setInterval(() => {
    drainDueInviteEmails().catch((err) => logger.error({ err }, '[invite] scheduled email drain failed'));
  }, INVITE_DRAIN_INTERVAL_MS);
  interval.unref?.();

  logger.info({ intervalMs: INVITE_DRAIN_INTERVAL_MS }, '[invite] email scheduler started');
}
