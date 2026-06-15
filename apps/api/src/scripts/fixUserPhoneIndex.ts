import { connectDb, disconnectDb } from '../config/db.js';
import { logger } from '../config/logger.js';
import { User } from '../models/User.js';

async function main() {
  await connectDb();

  const collection = User.collection;

  const unset = await collection.updateMany({ phone: null }, { $unset: { phone: '' } });
  logger.info({ matched: unset.matchedCount, modified: unset.modifiedCount }, 'Unset null user phone values');

  const indexes = await collection.indexes();
  if (indexes.some((index) => index.name === 'phone_1')) {
    await collection.dropIndex('phone_1');
    logger.info('Dropped existing phone_1 index');
  }

  await collection.createIndex(
    { phone: 1 },
    {
      name: 'phone_1',
      unique: true,
      sparse: true,
    },
  );
  logger.info('Created sparse unique phone_1 index');
}

main()
  .catch((err) => {
    logger.error({ err }, 'Failed to repair user phone index');
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDb();
  });
