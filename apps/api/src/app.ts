import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';

import { env } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';

import { authRouter } from './routes/auth.js';
import { authOtpRouter } from './routes/authOtp.js';
import { AUTHENTICA_LIVE, getBalance } from './lib/authentica.js';
import { shiftsRouter } from './routes/shifts.js';
import { attendanceRouter } from './routes/attendance.js';
import { requestsRouter } from './routes/requests.js';
import { biometricsRouter } from './routes/biometrics.js';
import { companyRouter } from './routes/company.js';
import { invitesRouter } from './routes/invites.js';
import { dashboardRouter } from './routes/dashboard.js';
import { whatsappRouter } from './routes/whatsapp.js';
import { pushRouter } from './routes/push.js';
import { privacyRouter } from './routes/privacy.js';
import { digestRouter } from './routes/digest.js';
import { journeyRouter } from './routes/journey.js';
import { leaderboardRouter } from './routes/leaderboard.js';
import { auditRouter } from './routes/audit.js';
import { reportsRouter } from './routes/reports.js';
import { teamsRouter } from './routes/teams.js';
import { notificationsRouter } from './routes/notifications.js';
import { seedRouter } from './routes/seed.js';
import { feedbackRouter } from './routes/feedback.js';
import { scheduledShiftsRouter } from './routes/scheduledShifts.js';
import { rewardsRouter } from './routes/rewards.js';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: (origin, cb) => cb(null, true),
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));

  app.get('/health', (_req, res) => res.json({ ok: true, service: 'availo-api' }));
  app.get('/health/authentica', async (_req, res, next) => {
    try {
      const live = AUTHENTICA_LIVE();
      const balance = live ? await getBalance().catch(() => null) : null;
      res.json({ live, balance, mode: live ? 'live' : 'mock' });
    } catch (err) {
      next(err);
    }
  });

  app.use('/api/auth', authRouter);
  app.use('/api/auth/otp', authOtpRouter);
  app.use('/api/shifts', shiftsRouter);
  app.use('/api/attendance', attendanceRouter);
  app.use('/api/requests', requestsRouter);
  app.use('/api/biometrics', biometricsRouter);
  app.use('/api/company', companyRouter);
  app.use('/api/invites', invitesRouter);
  app.use('/api/dashboard', dashboardRouter);
  app.use('/api/whatsapp', whatsappRouter);
  app.use('/api/push', pushRouter);
  app.use('/api/privacy', privacyRouter);
  app.use('/api/digest', digestRouter);
  app.use('/api/journey', journeyRouter);
  app.use('/api/leaderboard', leaderboardRouter);
  app.use('/api/audit', auditRouter);
  app.use('/api/reports', reportsRouter);
  app.use('/api/teams', teamsRouter);
  app.use('/api/notifications', notificationsRouter);
  app.use('/api/seed', seedRouter);
  app.use('/api/feedback', feedbackRouter);
  app.use('/api/scheduled-shifts', scheduledShiftsRouter);
  app.use('/api/rewards', rewardsRouter);

  app.use(errorHandler);

  return app;
}
