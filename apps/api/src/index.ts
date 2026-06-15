import http from 'node:http';
import { createApp } from './app.js';
import { connectDb } from './config/db.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { initIO } from './realtime/io.js';
import { startInviteEmailScheduler } from './services/inviteDelivery.js';

async function main() {
  await connectDb();
  const app = createApp();
  const server = http.createServer(app);
  initIO(server);
  server.listen(env.PORT, () => {
    logger.info(`Availo API listening on http://localhost:${env.PORT}`);
  });
  startInviteEmailScheduler();
}

main().catch((err) => {
  logger.error(err, 'Startup failed');
  process.exit(1);
});
