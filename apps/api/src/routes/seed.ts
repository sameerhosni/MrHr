import { Router } from 'express';
import { requireAuth, requireRole, type AuthedRequest } from '../middleware/auth.js';
import { Company } from '../models/Company.js';
import { ensureMilestoneDefinitions } from '../services/seedMilestones.js';
import { notFound, forbidden } from '../lib/errors.js';

export const seedRouter = Router();

// Seed milestone definitions for all companies
seedRouter.post('/milestones', requireAuth, requireRole('admin'), async (req: AuthedRequest, res, next) => {
  try {
    const companies = await Company.find({ active: true });

    if (companies.length === 0) {
      return res.json({ message: 'No active companies found', seeded: 0 });
    }

    let totalSeeded = 0;
    const results: Array<{ companyId: string; companyName: string; count: number }> = [];

    for (const company of companies) {
      const count = await ensureMilestoneDefinitions(company._id);
      totalSeeded += count;
      results.push({
        companyId: company._id.toString(),
        companyName: company.name,
        count,
      });
    }

    res.json({
      message: `Seeded milestone definitions for ${companies.length} companies`,
      totalSeeded,
      companies: results,
    });
  } catch (err) {
    next(err);
  }
});

// Seed milestone definitions for a specific company
seedRouter.post('/milestones/:companyId', requireAuth, requireRole('admin'), async (req: AuthedRequest, res, next) => {
  try {
    const { companyId } = req.params;
    const company = await Company.findById(companyId);
    if (!company) throw notFound('Company not found');

    const count = await ensureMilestoneDefinitions(company._id);

    res.json({
      message: 'Milestone definitions seeded successfully',
      companyId: company._id.toString(),
      companyName: company.name,
      count,
    });
  } catch (err) {
    next(err);
  }
});
