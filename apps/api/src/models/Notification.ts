import { Schema, model, Types, type InferSchemaType } from 'mongoose';

export const NOTIFICATION_KINDS = [
  'request_new',
  'request_decided',
  'attendance_check_in',
  'attendance_check_out',
  'attendance_check_out_early',
  'invite_created',
  'biometric_enrolled',
  'system',
] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

const NotificationSchema = new Schema(
  {
    companyId: { type: Types.ObjectId, ref: 'Company', required: true, index: true },
    // Recipient (a single user). For broadcast events we write one row per recipient.
    userId: { type: Types.ObjectId, ref: 'User', index: true },
    actorId: { type: Types.ObjectId, ref: 'User', default: null },
    kind: { type: String, enum: NOTIFICATION_KINDS, default: 'system', index: true },
    channel: { type: String, enum: ['inapp', 'push', 'whatsapp', 'email'], required: true, default: 'inapp' },
    subject: { type: String },
    body: { type: String, required: true },
    relatedType: { type: String, default: null },
    relatedId: { type: Types.ObjectId, default: null },
    metadata: { type: Schema.Types.Mixed, default: {} },
    status: { type: String, enum: ['queued', 'sent', 'failed', 'read'], default: 'sent', index: true },
    error: { type: String, default: null },
    sentAt: { type: Date, default: null },
    readAt: { type: Date, default: null, index: true },
  },
  { timestamps: true },
);

NotificationSchema.index({ companyId: 1, userId: 1, createdAt: -1 });
NotificationSchema.index({ companyId: 1, userId: 1, readAt: 1 });

export type NotificationDoc = InferSchemaType<typeof NotificationSchema>;
export const Notification = model('Notification', NotificationSchema);
