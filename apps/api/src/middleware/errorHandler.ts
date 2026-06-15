import type { Request, Response, NextFunction } from 'express';
import { HttpError } from '../lib/errors.js';
import { logger } from '../config/logger.js';

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, details: err.details });
  }
  logger.error(err);
  return res.status(500).json({ error: 'Internal Server Error' });
}
