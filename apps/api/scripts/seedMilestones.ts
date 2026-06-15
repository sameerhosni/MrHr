import 'dotenv/config';
import { connectDb } from '../src/config/db.js';
import { Company } from '../src/models/Company.js';
import { MilestoneDefinition } from '../src/models/MilestoneDefinition.js';
import { ensureMilestoneDefinitions } from '../src/services/seedMilestones.js';

async function seedAll() {
  await connectDb();

  // Fix old index issue if it exists
  try {
    const collection = MilestoneDefinition.collection;
    const indexes = await collection.indexes();
    const oldIndex = indexes.find(idx => idx.key?.id === 1 && !idx.key?.companyId);
    if (oldIndex) {
      console.log('Dropping old global unique index on "id"...');
      await collection.dropIndex(oldIndex.name);
      console.log('Old index dropped successfully');
    }
  } catch (err) {
    // Ignore errors if index doesn't exist or can't be dropped
    console.log('Index check completed');
  }

  const companies = await Company.find({ active: true });

  if (companies.length === 0) {
    console.log('No active companies found. Creating a test company...');
    // Create a test company if none exists
    const testCompany = await Company.create({
      name: 'Test Company',
      code: 'TEST-001',
      officeName: 'Test Office',
      locations: [{
        name: 'Main Office',
        address: '123 Test St',
        latitude: 40.7128,
        longitude: -74.006,
        radiusMeters: 100,
      }],
    });
    companies.push(testCompany);
  }

  let totalSeeded = 0;
  for (const company of companies) {
    console.log(`Seeding milestones for: ${company.name}`);
    const count = await ensureMilestoneDefinitions(company._id);
    totalSeeded += count;
    console.log(`  - Seeded ${count} milestone definitions`);
  }

  console.log(`\n✅ Successfully seeded ${totalSeeded} milestone definitions for ${companies.length} company(ies)`);
  process.exit(0);
}

seedAll().catch((err) => {
  console.error('❌ Seeding failed:', err);
  process.exit(1);
});
