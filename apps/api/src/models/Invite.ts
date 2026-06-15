import { Schema, model, Types, type InferSchemaType } from 'mongoose';
import { randomBytes } from 'node:crypto';

const InviteSchema = new Schema(
  {
    companyId: { type: Types.ObjectId, ref: 'Company', required: true, index: true },
    email: { type: String, lowercase: true, trim: true, index: true },
    phone: { type: String, trim: true, index: true },
    fullName: { type: String, trim: true, default: null },
    department: { type: String, trim: true, default: null },
    role: { type: String, enum: ['employee', 'manager'], default: 'employee' },
    token: { type: String, required: true, unique: true, default: () => randomBytes(24).toString('hex') },
    scheduledFor: { type: Date, default: null },
    sentAt: { type: Date, default: null },
    acceptedAt: { type: Date, default: null },
    invitedBy: { type: Types.ObjectId, ref: 'User', required: true },
    shiftId: { type: Types.ObjectId, ref: 'Shift', default: null },
  },
  { timestamps: true },
);

InviteSchema.pre('validate', function (next) {
  if (!this.email && !this.phone) {
    next(new Error('email or phone is required'));
    return;
  }
  next();
});

export type InviteDoc = InferSchemaType<typeof InviteSchema>;
export const Invite = model('Invite', InviteSchema);
