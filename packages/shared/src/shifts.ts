import { z } from 'zod';

export const ShiftSchema = z.object({
  id: z.string(),
  name: z.string(),
  startTime: z.string(),
  endTime: z.string(),
  timezone: z.string(),
});
export type Shift = z.infer<typeof ShiftSchema>;

export const CheckInSchema = z.object({
  shiftId: z.string().optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  biometricVerified: z.boolean().default(false),
  // BRD §FR-D.08 — offline queue replay
  idempotencyKey: z.string().min(8).max(64).optional(),
  capturedAt: z.string().datetime().optional(),
  // BRD §FR-F.03 — when supplied with an approved request id, bypasses the geofence check.
  approvedRequestId: z.string().optional(),
});

// BRD §FR-F.03 — GPS Mismatch approval request payload.
export const GpsMismatchSchema = z.object({
  shiftId: z.string().optional(),
  latitude: z.number(),
  longitude: z.number(),
  reason: z.string().min(3).max(500),
  // Optional selfie (base64). Capped on the API to ~1 MB.
  selfie: z.string().optional(),
});

export const CheckOutSchema = z.object({
  attendanceId: z.string(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  idempotencyKey: z.string().min(8).max(64).optional(),
  capturedAt: z.string().datetime().optional(),
});

export const AttendanceSchema = z.object({
  id: z.string(),
  userId: z.string(),
  shiftId: z.string().nullable().optional(),
  checkInAt: z.string(),
  checkOutAt: z.string().nullable(),
  durationMinutes: z.number().nullable(),
  onTime: z.boolean().nullable(),
});
export type Attendance = z.infer<typeof AttendanceSchema>;

export const LeaveRequestSchema = z.object({
  type: z.enum(['annual', 'sick', 'casual', 'unpaid']),
  startDate: z.string(),
  endDate: z.string(),
  reason: z.string().max(500),
});

export const SwapRequestSchema = z.object({
  attendanceDate: z.string(),
  swapWithUserId: z.string(),
  reason: z.string().max(500),
});

export const AbsenceReportSchema = z.object({
  date: z.string(),
  reason: z.string().max(500),
});

export const EarlyReleaseSchema = z.object({
  attendanceId: z.string(),
  requestedReleaseTime: z.string().optional(),
  reason: z.string().max(500),
});
