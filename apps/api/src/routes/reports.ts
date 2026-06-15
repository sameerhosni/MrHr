import { Router } from 'express';
import { z } from 'zod';
import { Types } from 'mongoose';
import PDFDocument from 'pdfkit';
import { requireAuth, requireRole, type AuthedRequest } from '../middleware/auth.js';
import { Attendance } from '../models/Attendance.js';
import { User } from '../models/User.js';
import { Company } from '../models/Company.js';
import { Shift } from '../models/Shift.js';
import { recordAudit } from '../services/audit.js';
import { badRequest } from '../lib/errors.js';
import { resolveAccessibleTeamIds } from '../lib/teamScope.js';

export const reportsRouter = Router();

// ---------------- Mudad CSV (BRD §FR-G.04) ----------------

const MudadQuery = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  locale: z.enum(['ar', 'en']).default('en'),
  teamId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
});

const HEADERS_EN = [
  'date',
  'employee_id',
  'employee_name',
  'role',
  'shift_name',
  'check_in_at',
  'check_out_at',
  'duration_minutes',
  'on_time',
  'early_checkout',
  'flag_reason',
  'verification_method',
];

// Saudi-dialect headers per BRD §11.6 ("Arabic headers in Arabic exports")
const HEADERS_AR = [
  'التاريخ',
  'رقم الموظف',
  'اسم الموظف',
  'الدور',
  'اسم المناوبة',
  'وقت الحضور',
  'وقت الانصراف',
  'مدة الدقائق',
  'في الوقت',
  'انصراف مبكر',
  'سبب التنبيه',
  'طريقة التحقق',
];

function csvEscape(s: unknown): string {
  if (s === null || s === undefined) return '';
  const v = String(s);
  if (v.includes(',') || v.includes('"') || v.includes('\n')) {
    return `"${v.replace(/"/g, '""')}"`;
  }
  return v;
}

reportsRouter.get(
  '/mudad',
  requireAuth,
  requireRole('manager', 'admin'),
  async (req: AuthedRequest, res, next) => {
    try {
      const parsed = MudadQuery.safeParse(req.query);
      if (!parsed.success) throw badRequest('Invalid query', parsed.error.flatten());
      const { from, to, locale, teamId } = parsed.data;

      const start = new Date(`${from}T00:00:00.000Z`);
      const end = new Date(`${to}T23:59:59.999Z`);
      if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) throw badRequest('Invalid date');
      if (start > end) throw badRequest('from must be <= to');

      const companyId = new Types.ObjectId(req.auth!.companyId);
      const accessibleTeamIds = await resolveAccessibleTeamIds(req.auth!, teamId);
      const userIdsForTeam = accessibleTeamIds
        ? await User.find({ companyId, teamId: { $in: accessibleTeamIds } }).distinct('_id')
        : null;
      const rows = await Attendance.find({
        companyId,
        ...(userIdsForTeam ? { userId: { $in: userIdsForTeam } } : {}),
        checkInAt: { $gte: start, $lte: end },
      })
        .sort({ checkInAt: 1 })
        .lean();

      // Resolve user + shift names in batch
      const userIds = [...new Set(rows.map((r: any) => String(r.userId)))];
      const shiftIds = [...new Set(rows.map((r: any) => String(r.shiftId)).filter(Boolean))];
      const [users, shifts] = await Promise.all([
        User.find({ _id: { $in: userIds } }).select({ _id: 1, name: 1, role: 1 }).lean(),
        Shift.find({ _id: { $in: shiftIds } }).select({ _id: 1, name: 1 }).lean(),
      ]);
      const userById = new Map(users.map((u: any) => [String(u._id), u]));
      const shiftById = new Map(shifts.map((s: any) => [String(s._id), s]));

      const headers = locale === 'ar' ? HEADERS_AR : HEADERS_EN;
      const lines: string[] = [];
      lines.push(headers.map(csvEscape).join(','));
      for (const r of rows as any[]) {
        const user = userById.get(String(r.userId));
        const shift = r.shiftId ? shiftById.get(String(r.shiftId)) : null;
        const dateOnly = r.checkInAt.toISOString().slice(0, 10);
        const verification = r.checkInBiometric ? 'biometric' : 'manual';
        const cells = [
          dateOnly,
          String(r.userId),
          (user as any)?.name ?? '',
          (user as any)?.role ?? '',
          (shift as any)?.name ?? '',
          r.checkInAt.toISOString(),
          r.checkOutAt ? new Date(r.checkOutAt).toISOString() : '',
          r.durationMinutes ?? '',
          r.onTime === null ? '' : r.onTime ? 'yes' : 'no',
          r.flagReason === 'early_checkout' ? 'yes' : 'no',
          r.flagReason ?? '',
          verification,
        ];
        lines.push(cells.map(csvEscape).join(','));
      }

      const filename = `availo-mudad-${from}-to-${to}-${locale}.csv`;

      await recordAudit({
        companyId: req.auth!.companyId,
        actorId: req.auth!.sub,
        action: 'report.mudad.exported',
        metadata: { from, to, locale, teamId: teamId ?? null, rows: rows.length },
        ip: req.ip,
      });

      // BOM helps Excel render UTF-8 (especially Arabic) correctly.
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send('﻿' + lines.join('\r\n'));
    } catch (err) {
      next(err);
    }
  },
);

// ---------------- Personal report PDF (BRD §FR-G.01) ----------------

const PersonalQuery = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  teamId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
});

reportsRouter.get('/personal/pdf', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const parsed = PersonalQuery.safeParse(req.query);
    if (!parsed.success) throw badRequest('Invalid query', parsed.error.flatten());

    // Default range: last 30 days
    const today = new Date();
    const defaultFrom = new Date(today);
    defaultFrom.setDate(defaultFrom.getDate() - 30);
    const start = parsed.data.from
      ? new Date(`${parsed.data.from}T00:00:00.000Z`)
      : defaultFrom;
    const end = parsed.data.to
      ? new Date(`${parsed.data.to}T23:59:59.999Z`)
      : today;
    const teamId = parsed.data.teamId;
    if (teamId && req.auth!.role === 'employee') {
      throw badRequest('teamId is only available to managers and admins');
    }
    const companyId = new Types.ObjectId(req.auth!.companyId);
    const accessibleTeamIds = teamId
      ? await resolveAccessibleTeamIds(req.auth!, teamId)
      : null;
    const userIdsForTeam = accessibleTeamIds
      ? await User.find({ companyId, teamId: { $in: accessibleTeamIds } }).distinct('_id')
      : null;

    const [user, company, attendances] = await Promise.all([
      User.findById(req.auth!.sub).lean(),
      Company.findById(req.auth!.companyId).lean(),
      Attendance.find({
        ...(userIdsForTeam ? { companyId, userId: { $in: userIdsForTeam } } : { userId: req.auth!.sub }),
        checkInAt: { $gte: start, $lte: end },
      })
        .sort({ checkInAt: 1 })
        .lean(),
    ]);
    if (!user || !company) throw badRequest('Not found');

    await recordAudit({
      companyId: req.auth!.companyId,
      actorId: req.auth!.sub,
      action: 'report.personal.exported',
      metadata: { from: start.toISOString(), to: end.toISOString(), teamId: teamId ?? null, shifts: attendances.length },
      ip: req.ip,
    });

    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    const filename = `availo-${(user as any).email}-${start.toISOString().slice(0, 10)}-to-${end.toISOString().slice(0, 10)}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    doc.pipe(res);

    // Header
    doc
      .fillColor('#2A3EB1')
      .fontSize(22)
      .text('Availo · WorkForce', { align: 'left' })
      .fillColor('#0F172A')
      .fontSize(14)
      .text('Personal Attendance Report', { align: 'left' })
      .moveDown(0.5);

    doc
      .fontSize(10)
      .fillColor('#475569')
      .text(`Employee: ${(user as any).name}`)
      .text(`Email: ${(user as any).email}`)
      .text(`Company: ${(company as any).name}`)
      .text(
        `Period: ${start.toISOString().slice(0, 10)} to ${end.toISOString().slice(0, 10)}`,
      )
      .text(`Generated: ${new Date().toISOString()}`)
      .moveDown(1);

    // Summary stats
    const totalShifts = attendances.length;
    const totalMinutes = attendances.reduce((s, a) => s + (a.durationMinutes ?? 0), 0);
    const flagged = attendances.filter((a: any) => a.flagged).length;
    const onTime = attendances.filter((a: any) => a.onTime === true).length;
    const totalHours = (totalMinutes / 60).toFixed(1);

    const summaryX = 50;
    const summaryY = doc.y;
    drawSummaryCard(doc, summaryX, summaryY, 'Total shifts', String(totalShifts));
    drawSummaryCard(doc, summaryX + 130, summaryY, 'Total hours', `${totalHours}h`);
    drawSummaryCard(doc, summaryX + 260, summaryY, 'On-time', String(onTime));
    drawSummaryCard(doc, summaryX + 390, summaryY, 'Flagged', String(flagged));
    doc.y = summaryY + 60;
    doc.moveDown(0.5);

    // Table header
    doc
      .fontSize(11)
      .fillColor('#0F172A')
      .text('Shifts', { underline: true })
      .moveDown(0.3);

    const colX = { date: 50, in: 150, out: 240, dur: 330, flag: 400, ver: 470 };
    doc.fontSize(9).fillColor('#475569');
    doc.text('Date', colX.date, doc.y, { continued: true, width: 100 });
    doc.text('Check-in', colX.in - 50, doc.y, { continued: true, width: 90 });
    doc.text('Check-out', colX.out - 140, doc.y, { continued: true, width: 90 });
    doc.text('Mins', colX.dur - 230, doc.y, { continued: true, width: 70 });
    doc.text('Flag', colX.flag - 300, doc.y, { continued: true, width: 70 });
    doc.text('Verify', colX.ver - 370, doc.y, { width: 70 });
    doc.moveDown(0.4);
    doc
      .strokeColor('#E2E6F0')
      .moveTo(50, doc.y)
      .lineTo(545, doc.y)
      .stroke();
    doc.moveDown(0.3);

    if (attendances.length === 0) {
      doc.fillColor('#94A3B8').text('No shifts in this period.', { align: 'center' }).moveDown();
    }
    for (const a of attendances as any[]) {
      const date = new Date(a.checkInAt).toISOString().slice(0, 10);
      const inT = new Date(a.checkInAt).toISOString().slice(11, 16);
      const outT = a.checkOutAt ? new Date(a.checkOutAt).toISOString().slice(11, 16) : '—';
      const dur = a.durationMinutes ?? '—';
      const flag = a.flagReason ?? (a.flagged ? 'flagged' : '');
      const ver = a.checkInBiometric ? 'bio' : 'manual';
      doc
        .fillColor('#0F172A')
        .fontSize(9)
        .text(date, 50, doc.y, { continued: true, width: 100 })
        .text(inT, 0, doc.y, { continued: true, width: 90 })
        .text(outT, 0, doc.y, { continued: true, width: 90 })
        .text(String(dur), 0, doc.y, { continued: true, width: 70 })
        .text(flag, 0, doc.y, { continued: true, width: 70 })
        .text(ver, 0, doc.y, { width: 70 });
      doc.moveDown(0.2);
    }

    doc.moveDown(2);
    doc
      .fontSize(8)
      .fillColor('#94A3B8')
      .text(
        'Generated by Availo WorkForce. Verifiable via the Availo audit log.',
        { align: 'center' },
      );

    doc.end();
  } catch (err) {
    next(err);
  }
});

function drawSummaryCard(doc: PDFKit.PDFDocument, x: number, y: number, label: string, value: string) {
  doc
    .roundedRect(x, y, 120, 50, 8)
    .fillAndStroke('#EEF1FA', '#E2E6F0')
    .fillColor('#475569')
    .fontSize(8)
    .text(label, x + 10, y + 8, { width: 100 })
    .fillColor('#1E2C85')
    .fontSize(16)
    .text(value, x + 10, y + 22, { width: 100 });
}
