import { Types } from 'mongoose';
import type { HydratedDocument } from 'mongoose';
import { Notification, type NotificationDoc, type NotificationKind } from '../models/Notification.js';
import { User } from '../models/User.js';
import { Team } from '../models/Team.js';
import { logger } from '../config/logger.js';
import { emitToCompany } from '../realtime/io.js';
import { env } from '../config/env.js';
import nodemailer from 'nodemailer';

// Create SMTP transporter (lazy initialization, only created when needed)
let transporter: nodemailer.Transporter | null = null;

function getTransporter(): nodemailer.Transporter | null {
  if (transporter) return transporter;

  // Only create transporter if SMTP credentials are configured
  if (!env.SMTP_USER || !env.SMTP_PASSWORD) {
    logger.warn('⚠️ SMTP credentials not configured. Email sending will be mocked.');
    return null;
  }

  try {
    logger.info(`📧 Initializing SMTP transporter for ${env.SMTP_HOST}:${env.SMTP_PORT} as ${env.SMTP_USER}...`);
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE, // true for 465, false for other ports
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASSWORD,
      },
      // Connection pool settings
      pool: true,
      maxConnections: 5,
      maxMessages: 100,
      debug: env.NODE_ENV === 'development', // Enable debug logs in development
      logger: env.NODE_ENV === 'development', // Enable logger in development
    });
    logger.info(`✅ SMTP transporter configured successfully for ${env.SMTP_HOST}:${env.SMTP_PORT} (secure: ${env.SMTP_SECURE})`);
    return transporter;
  } catch (err) {
    logger.error({ err }, '❌ Failed to create SMTP transporter');
    return null;
  }
}

type EnqueueInput = {
  companyId: string;
  userId?: string;
  toEmail?: string; // Recipient email for email notifications
  channel?: 'inapp' | 'push' | 'whatsapp' | 'email';
  subject?: string;
  body: string;
  kind?: NotificationKind;
  actorId?: string;
  relatedType?: string;
  relatedId?: string;
  metadata?: Record<string, unknown>;
  awaitDelivery?: boolean;
};

async function deliverNotification(doc: HydratedDocument<NotificationDoc>, input: EnqueueInput, channel: EnqueueInput['channel']) {
  try {
    if (channel === 'email' && input.toEmail) {
      logger.info({ to: input.toEmail, subject: input.subject }, '[email] attempting to send...');

      if (env.NOTIFICATIONS_MODE === 'live') {
        const transport = getTransporter();
        if (!transport) {
          throw new Error('SMTP credentials not configured');
        }

        const info = await transport.sendMail({
          from: `"${env.EMAIL_FROM_NAME}" <${env.EMAIL_FROM}>`,
          to: input.toEmail,
          subject: input.subject || 'Notification from Availo',
          html: input.body,
        });
        logger.info({
          to: input.toEmail,
          subject: input.subject,
          messageId: info.messageId,
          response: info.response,
        }, '[email] ✅ SENT SUCCESSFULLY via SMTP');
      } else {
        logger.info(
          { to: input.toEmail, subject: input.subject },
          '[email] 🔶 MOCK MODE - Set NOTIFICATIONS_MODE=live to send real emails',
        );
      }
    } else if (channel === 'whatsapp' || channel === 'push') {
      logger.info({ channel, to: input.userId }, '[notif:mock] sent');
    } else {
      logger.info({ channel, to: input.userId }, '[notif:mock] sent');
    }
    doc.set({ status: 'sent', sentAt: new Date(), error: null });
    await doc.save();
  } catch (err: any) {
    logger.error({
      err: err?.message,
      stack: err?.stack,
      channel,
      to: input.toEmail || input.userId,
    }, '[email] ❌ FAILED to send');
    doc.set({ status: 'failed', error: String(err?.message ?? err) });
    await doc.save();
    throw err;
  }
}

export async function enqueueNotification(input: EnqueueInput) {
  const channel = input.channel ?? 'email';
  const doc = await Notification.create({
    companyId: input.companyId,
    userId: input.userId ?? null,
    actorId: input.actorId ?? null,
    kind: input.kind ?? 'system',
    channel,
    subject: input.subject,
    body: input.body,
    relatedType: input.relatedType ?? null,
    relatedId: input.relatedId ? new Types.ObjectId(input.relatedId) : null,
    metadata: input.metadata ?? {},
    status: channel === 'inapp' ? 'sent' : 'queued',
    sentAt: channel === 'inapp' ? new Date() : null,
  });

  // Log notification creation
  logger.info({
    notificationId: String(doc._id),
    channel,
    toEmail: input.toEmail,
    subject: input.subject,
    kind: input.kind,
    notificationsMode: env.NOTIFICATIONS_MODE,
  }, '[notification] queued');

  if (channel !== 'inapp') {
    if (input.awaitDelivery) {
      await deliverNotification(doc, input, channel);
    } else {
      setImmediate(() => {
        deliverNotification(doc, input, channel).catch(() => null);
      });
    }
  }
  return doc;
}

/**
 * Fan out an in-app notification to every admin and manager in the company.
 * Used for events that admins need to see in their inbox (new requests, etc.).
 * Emits 'notification:new' so connected clients can refresh the inbox in real-time.
 */
export async function notifyCompanyManagers(input: {
  companyId: string;
  kind: NotificationKind;
  body: string;
  subject?: string;
  actorId?: string;
  relatedType?: string;
  relatedId?: string;
  metadata?: Record<string, unknown>;
  // Optional: also restrict to managers of a specific team
  teamId?: string;
  // Optional: include team-managers only (no global admins)
  teamManagersOnly?: boolean;
}) {
  const filter: any = { companyId: input.companyId, role: { $in: ['admin', 'manager'] } };
  if (input.teamManagersOnly) filter.role = 'manager';

  let recipientIds: string[] = [];
  if (input.teamId) {
    const team = await Team.findOne({ _id: input.teamId, companyId: input.companyId }).lean();
    if (team?.managerId) recipientIds.push(String(team.managerId));
    // Also notify global admins so they always see request flow
    if (!input.teamManagersOnly) {
      const admins = await User.find({ companyId: input.companyId, role: 'admin' }).distinct('_id');
      recipientIds.push(...admins.map(String));
    }
  } else {
    const users = await User.find(filter).distinct('_id');
    recipientIds = users.map(String);
  }
  // Don't notify the actor about their own action
  if (input.actorId) recipientIds = recipientIds.filter((id) => id !== input.actorId);
  // Dedup
  recipientIds = [...new Set(recipientIds)];

  if (recipientIds.length === 0) return [];

  const docs = await Notification.insertMany(
    recipientIds.map((uid) => ({
      companyId: input.companyId,
      userId: uid,
      actorId: input.actorId ?? null,
      kind: input.kind,
      channel: 'inapp',
      subject: input.subject,
      body: input.body,
      relatedType: input.relatedType ?? null,
      relatedId: input.relatedId ? new Types.ObjectId(input.relatedId) : null,
      metadata: input.metadata ?? {},
      status: 'sent',
      sentAt: new Date(),
    })),
  );

  // Notify each recipient room (we already join 'company:<id>'; clients filter on userId)
  emitToCompany(input.companyId, 'notification:new', {
    kind: input.kind,
    recipients: recipientIds,
    body: input.body,
    relatedType: input.relatedType ?? null,
    relatedId: input.relatedId ?? null,
    createdAt: new Date().toISOString(),
  });

  return docs;
}

/**
 * Verify SMTP connection (useful for health checks)
 */
export async function verifySmtpConnection(): Promise<boolean> {
  const transport = getTransporter();
  if (!transport) return false;

  try {
    await transport.verify();
    return true;
  } catch {
    return false;
  }
}
