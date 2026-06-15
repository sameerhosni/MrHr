import { Router } from 'express';
import { z } from 'zod';
import { Types } from 'mongoose';
import { randomBytes } from 'node:crypto';
import { validateBody } from '../middleware/validate.js';
import { requireAuth, requireRole, type AuthedRequest } from '../middleware/auth.js';
import { Company } from '../models/Company.js';
import { UserMilestone } from '../models/UserMilestone.js';
import { MilestoneDefinition } from '../models/MilestoneDefinition.js';
import { recordAudit } from '../services/audit.js';
import { conflict, HttpError, notFound } from '../lib/errors.js';
import { ensureMilestoneDefinitions } from '../services/seedMilestones.js';
import { awardMilestone } from '../services/gamification.js';
import { env } from '../config/env.js';

export const companyRouter = Router();

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function findCompanyByName(name: string, excludeCompanyId?: string) {
  const trimmedName = name.trim();
  if (!trimmedName) return null;
  const filter: Record<string, unknown> = {
    name: new RegExp(`^${escapeRegExp(trimmedName)}$`, 'i'),
  };
  if (excludeCompanyId) filter._id = { $ne: new Types.ObjectId(excludeCompanyId) };
  return Company.findOne(filter).select({ _id: 1, name: 1 }).lean();
}

companyRouter.get('/me', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const company = await Company.findById(req.auth!.companyId);
    if (!company) throw notFound();
    res.json({ company });
  } catch (err) {
    next(err);
  }
});

const LocationSchema = z.object({
  companyName: z.string().min(2).max(120).optional(),
  label: z.string().min(2).max(120),
  latitude: z.number(),
  longitude: z.number(),
  radiusMeters: z.number().min(10).max(5000).default(100),
});

const ApprovedLocationSchema = z.object({
  label: z.string().min(2).max(120),
  latitude: z.number(),
  longitude: z.number(),
  radiusMeters: z.number().min(10).max(5000).default(150),
});

const PlacesAutocompleteSchema = z.object({
  input: z.string().trim().min(3).max(200),
  sessionToken: z.string().trim().min(1).max(36).optional(),
});

const PlaceDetailsSchema = z.object({
  placeId: z.string().trim().min(1).max(300),
  sessionToken: z.string().trim().min(1).max(36).optional(),
});

function googlePlacesApiKey() {
  const key = env.GOOGLE_PLACES_API_KEY?.trim();
  if (!key) throw new HttpError(503, 'Google Places API key is not configured');
  return key;
}

async function googlePlacesRequest<T>(path: string, init: RequestInit, fieldMask: string): Promise<T> {
  const response = await fetch(`https://places.googleapis.com/v1/${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': googlePlacesApiKey(),
      'X-Goog-FieldMask': fieldMask,
      ...(init.headers ?? {}),
    },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new HttpError(502, 'Google location search failed', body);
  }
  return body as T;
}

companyRouter.get(
  '/code',
  requireAuth,
  requireRole('admin', 'manager'),
  async (req: AuthedRequest, res, next) => {
    try {
      const company = await Company.findById(req.auth!.companyId).select({ code: 1, name: 1 });
      if (!company) throw notFound();
      res.json({ code: company.code, name: company.name });
    } catch (err) {
      next(err);
    }
  },
);

companyRouter.get('/name-availability', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const name = String(req.query.name ?? '').trim();
    if (name.length < 2 || name.length > 120) {
      return res.status(400).json({ error: 'Company name must be between 2 and 120 characters' });
    }

    const existing = await findCompanyByName(name, req.auth!.companyId);
    res.json({ available: !existing });
  } catch (err) {
    next(err);
  }
});

companyRouter.post(
  '/places/autocomplete',
  requireAuth,
  validateBody(PlacesAutocompleteSchema),
  async (req: AuthedRequest, res, next) => {
    try {
      const body = req.body as z.infer<typeof PlacesAutocompleteSchema>;
      const result = await googlePlacesRequest<{
        suggestions?: Array<{
          placePrediction?: { placeId?: string; text?: { text?: string } };
        }>;
      }>(
        'places:autocomplete',
        {
          method: 'POST',
          body: JSON.stringify({
            input: body.input,
            sessionToken: body.sessionToken,
          }),
        },
        'suggestions.placePrediction.placeId,suggestions.placePrediction.text.text',
      );

      const predictions = (result.suggestions ?? [])
        .map((suggestion) => suggestion.placePrediction)
        .filter((prediction): prediction is { placeId: string; text?: { text?: string } } => !!prediction?.placeId)
        .map((prediction) => ({
          placeId: prediction.placeId,
          label: prediction.text?.text ?? body.input,
        }))
        .slice(0, 5);

      res.json({ predictions });
    } catch (err) {
      next(err);
    }
  },
);

companyRouter.post(
  '/places/details',
  requireAuth,
  validateBody(PlaceDetailsSchema),
  async (req: AuthedRequest, res, next) => {
    try {
      const body = req.body as z.infer<typeof PlaceDetailsSchema>;
      const query = body.sessionToken ? `?sessionToken=${encodeURIComponent(body.sessionToken)}` : '';
      const place = await googlePlacesRequest<{
        id?: string;
        formattedAddress?: string;
        displayName?: { text?: string };
        location?: { latitude?: number; longitude?: number };
      }>(
        `places/${encodeURIComponent(body.placeId)}${query}`,
        { method: 'GET' },
        'id,formattedAddress,displayName,location',
      );
      const latitude = place.location?.latitude;
      const longitude = place.location?.longitude;
      if (typeof latitude !== 'number' || typeof longitude !== 'number') {
        throw new HttpError(502, 'Google location response did not include coordinates');
      }

      res.json({
        place: {
          placeId: place.id ?? body.placeId,
          label: place.formattedAddress ?? place.displayName?.text ?? '',
          latitude,
          longitude,
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

companyRouter.post(
  '/code/regenerate',
  requireAuth,
  requireRole('admin'),
  async (req: AuthedRequest, res, next) => {
    try {
      const newCode = randomBytes(4).toString('base64url').slice(0, 6).toUpperCase().replace(/[^A-Z0-9]/g, 'X');
      const company = await Company.findByIdAndUpdate(
        req.auth!.companyId,
        { $set: { code: newCode } },
        { new: true },
      );
      if (!company) throw notFound();
      await recordAudit({
        companyId: req.auth!.companyId,
        actorId: req.auth!.sub,
        action: 'company.code_regenerated',
        targetType: 'Company',
        targetId: req.auth!.companyId,
        metadata: { newCode },
        ip: req.ip,
      });
      res.json({ code: company.code });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * BRD §FR-B.03 — Company timezone, work week, and shift defaults.
 * Admin / manager can update; daysOfWeek 0=Sun .. 6=Sat (KSA standard Sun..Thu).
 */
const ScheduleSchema = z.object({
  timezone: z
    .string()
    .min(3)
    .max(64)
    .refine(
      (tz) => {
        try {
          // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
          new Intl.DateTimeFormat('en-US', { timeZone: tz }).format(new Date());
          return true;
        } catch {
          return false;
        }
      },
      { message: 'Invalid IANA timezone' },
    )
    .optional(),
  workWeek: z
    .array(z.number().int().min(0).max(6))
    .min(1)
    .max(7)
    .refine((arr) => new Set(arr).size === arr.length, { message: 'duplicate day' })
    .optional(),
  earlyCheckoutThresholdMinutes: z.number().int().min(0).max(120).optional(),
  defaultLocale: z.enum(['ar', 'en']).optional(),
});

companyRouter.put(
  '/schedule',
  requireAuth,
  requireRole('admin', 'manager'),
  validateBody(ScheduleSchema),
  async (req: AuthedRequest, res, next) => {
    try {
      const body = req.body as z.infer<typeof ScheduleSchema>;
      const set: Record<string, unknown> = {};
      if (body.timezone) set.timezone = body.timezone;
      if (body.workWeek) set.workWeek = body.workWeek;
      if (body.earlyCheckoutThresholdMinutes !== undefined) {
        set['settings.earlyCheckoutThresholdMinutes'] = body.earlyCheckoutThresholdMinutes;
      }
      if (body.defaultLocale) set['settings.defaultLocale'] = body.defaultLocale;

      const company = await Company.findByIdAndUpdate(req.auth!.companyId, { $set: set }, { new: true });
      if (!company) throw notFound();
      await recordAudit({
        companyId: req.auth!.companyId,
        actorId: req.auth!.sub,
        action: 'company.schedule_updated',
        targetType: 'Company',
        targetId: req.auth!.companyId,
        metadata: set,
        ip: req.ip,
      });
      res.json({ company });
    } catch (err) {
      next(err);
    }
  },
);

companyRouter.post(
  '/location',
  requireAuth,
  requireRole('admin', 'manager'),
  validateBody(LocationSchema),
  async (req: AuthedRequest, res, next) => {
    try {
      const { companyName, ...location } = req.body as z.infer<typeof LocationSchema>;
      const set: Record<string, unknown> = { location };
      const trimmedCompanyName = companyName?.trim();
      if (trimmedCompanyName) {
        const existing = await findCompanyByName(trimmedCompanyName, req.auth!.companyId);
        if (existing) throw conflict('Company name is already registered');
        set.name = trimmedCompanyName;
      }
      const company = await Company.findByIdAndUpdate(
        req.auth!.companyId,
        { $set: set },
        { new: true },
      );

      // Auto-complete the Location Access milestone for the admin who saved it.
      const userId = req.auth!.sub;
      const companyOid = new Types.ObjectId(req.auth!.companyId);
      await ensureMilestoneDefinitions(companyOid);
      const definition = await MilestoneDefinition.findOne({
        companyId: companyOid,
        id: 'location-access',
        active: true,
      });
      if (definition) {
        await awardMilestone(userId, 'location_setup').catch(() => null);
        await UserMilestone.updateOne(
          {
            userId,
            companyId: companyOid,
            milestoneId: 'location-access',
          },
          {
            $setOnInsert: {
              userId,
              companyId: companyOid,
              milestoneId: 'location-access',
              milestoneDefinitionId: definition._id,
              completedAt: new Date(),
              pointsEarned: 0,
              repeatCount: 1,
            },
          },
          { upsert: true },
        );
      }

      res.json({ company });
    } catch (err) {
      next(err);
    }
  },
);

companyRouter.post(
  '/approved-locations',
  requireAuth,
  requireRole('admin', 'manager'),
  validateBody(ApprovedLocationSchema),
  async (req: AuthedRequest, res, next) => {
    try {
      const body = req.body as z.infer<typeof ApprovedLocationSchema>;
      const company = await Company.findByIdAndUpdate(
        req.auth!.companyId,
        {
          $push: {
            approvedLocations: {
              label: body.label,
              latitude: body.latitude,
              longitude: body.longitude,
              radiusMeters: body.radiusMeters,
              createdBy: new Types.ObjectId(req.auth!.sub),
              createdAt: new Date(),
            },
          },
        },
        { new: true },
      );
      if (!company) throw notFound();

      await recordAudit({
        companyId: req.auth!.companyId,
        actorId: req.auth!.sub,
        action: 'company.approved_location_added',
        targetType: 'Company',
        targetId: req.auth!.companyId,
        metadata: {
          label: body.label,
          latitude: body.latitude,
          longitude: body.longitude,
          radiusMeters: body.radiusMeters,
        },
        ip: req.ip,
      });

      res.json({ company });
    } catch (err) {
      next(err);
    }
  },
);
