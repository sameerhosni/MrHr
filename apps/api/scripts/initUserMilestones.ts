import 'dotenv/config';
import { connectDb } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import { Company } from '../src/models/Company.js';
import { MilestoneDefinition } from '../src/models/MilestoneDefinition.js';
import { UserMilestone } from '../src/models/UserMilestone.js';
import type { Types } from 'mongoose';

async function initUserMilestones(email: string) {
  await connectDb();

  console.log(`Looking for user: ${email}`);
  const user = await User.findOne({ email });
  if (!user) {
    console.error(`❌ User not found: ${email}`);
    process.exit(1);
  }

  console.log(`✅ Found user: ${user.name}`);
  console.log(`   Company ID: ${user.companyId}`);

  const company = await Company.findById(user.companyId);
  console.log(`   Company: ${company?.name || 'Unknown'}`);

  // Get milestone definitions for the company
  const definitions = await MilestoneDefinition.find({
    companyId: user.companyId,
    active: true,
  }).sort({ order: 1 });

  console.log(`\nFound ${definitions.length} milestone definitions`);

  // Auto-complete milestones that should be done
  const autoCompleteMilestones = definitions.filter(d => d.autoCompleted);
  console.log(`Auto-completing ${autoCompleteMilestones.length} milestones:`);

  let completedCount = 0;
  let totalPoints = 0;

  for (const def of autoCompleteMilestones) {
    // Check if already completed
    const existing = await UserMilestone.findOne({
      userId: user._id,
      companyId: user.companyId,
      milestoneId: def.id,
    });

    if (existing) {
      console.log(`  ✓ Already completed: ${def.title}`);
      continue;
    }

    // Create completion record
    await UserMilestone.create({
      userId: user._id,
      companyId: user.companyId,
      milestoneId: def.id,
      milestoneDefinitionId: def._id,
      completedAt: new Date(),
      pointsEarned: def.points,
      repeatCount: 1,
    });

    console.log(`  ✓ Completed: ${def.title} (+${def.points} pts)`);
    completedCount++;
    totalPoints += def.points;

    // Update user's milestonesCompleted array
    const g = user.gamification!;
    const milestonesCompleted: string[] = Array.isArray(g.milestonesCompleted) ? [...g.milestonesCompleted] : [];
    if (!milestonesCompleted.includes(def.id)) {
      milestonesCompleted.push(def.id);
      g.milestonesCompleted = milestonesCompleted;
    }
  }

  // Update user's total points
  if (totalPoints > 0) {
    const g = user.gamification!;
    g.balancePoints = (g.balancePoints ?? 0) + totalPoints;
    g.totalPoints = (g.totalPoints ?? 0) + totalPoints;

    // Update badge based on total points
    const BADGES = ['Starter', 'Bronze', 'Silver', 'Gold', 'Platinum'] as const;
    const BADGE_THRESHOLDS: Record<string, number> = { Starter: 0, Bronze: 100, Silver: 500, Gold: 1500, Platinum: 5000 };
    for (const b of BADGES) {
      const threshold = BADGE_THRESHOLDS[b];
      if (threshold !== undefined && g.totalPoints >= threshold) {
        g.badge = b;
      }
    }

    await user.save();
    console.log(`\n✅ Updated user stats:`);
    console.log(`   Total Points: ${g.totalPoints}`);
    console.log(`   Balance Points: ${g.balancePoints}`);
    console.log(`   Badge: ${g.badge}`);
    console.log(`   Milestones Completed: ${g.milestonesCompleted?.length || 0}`);
  }

  // Show all user milestones status
  const allUserMilestones = await UserMilestone.find({
    userId: user._id,
    companyId: user.companyId,
  }).sort({ completedAt: 1 });

  console.log(`\n📊 User Milestone Summary:`);
  console.log(`   Total Completed: ${allUserMilestones.length}/${definitions.length}`);

  console.log('\n✅ User milestone initialization complete!');
  process.exit(0);
}

const email = process.argv[2];
if (!email) {
  console.error('Usage: npx tsx scripts/initUserMilestones.ts <email>');
  process.exit(1);
}

initUserMilestones(email).catch((err) => {
  console.error('❌ Initialization failed:', err);
  process.exit(1);
});
