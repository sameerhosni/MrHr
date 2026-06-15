import mongoose from 'mongoose';
import { connectDb, disconnectDb } from '../../config/db.js';
import { Team } from '../../models/Team.js';
import { logger } from '../../config/logger.js';

/**
 * Migration: Add Teams feature
 *
 * This migration:
 * 1. Adds teamId field to User schema (handled automatically by Mongoose)
 * 2. Creates a default team "General Team" for each existing company
 */
export async function up() {
  logger.info('Starting teams migration...');

  await connectDb();

  // Mongoose will automatically add the teamId field to existing documents
  logger.info('teamId field added to User model (handled by Mongoose)');

  // Create default team for existing companies
  const db = mongoose.connection.db;
  if (!db) {
    throw new Error('MongoDB connection is not ready');
  }
  const companies = await db.collection('companies').find({}).toArray();

  for (const company of companies) {
    // Check if default team already exists
    const existingDefaultTeam = await Team.findOne({
      companyId: company._id,
      name: 'الفريق العام', // "General Team" in Arabic
    });

    if (!existingDefaultTeam) {
      await Team.create({
        companyId: company._id,
        name: 'الفريق العام',
        nameEn: 'General Team',
        description: 'Default team for unassigned employees',
        active: true,
        color: '#3B82F6',
        order: 999,
      });

      logger.info(`Created default team for company: ${company.name}`);
    }
  }

  logger.info(`Teams migration complete. Processed ${companies.length} companies.`);

  await disconnectDb();
}

export async function down() {
  logger.info('Teams migration: down (no-op)');
  // No down migration needed
  // If needed, we could:
  // 1. Remove teamId field from User schema (not possible without schema versioning)
  // 2. Delete all teams (destructive)
  logger.info('No actions taken. Teams feature cannot be safely rolled back.');
}
