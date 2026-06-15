import { Server as SocketIOServer } from 'socket.io';
import type { Server as HTTPServer } from 'node:http';
import { verifyAccessToken } from '../lib/tokens.js';
import { logger } from '../config/logger.js';

let io: SocketIOServer | null = null;

export function initIO(http: HTTPServer) {
  io = new SocketIOServer(http, { cors: { origin: '*' } });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token as string | undefined;
    if (!token) return next(new Error('No token'));
    try {
      const payload = verifyAccessToken(token);
      (socket.data as any).auth = payload;
      socket.join(`company:${payload.companyId}`);
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    logger.debug({ id: socket.id }, 'socket connected');
    socket.on('disconnect', () => logger.debug({ id: socket.id }, 'socket disconnected'));
  });

  return io;
}

export function getIO() {
  if (!io) throw new Error('Socket.io not initialized');
  return io;
}

export function emitToCompany(companyId: string, event: string, payload: unknown) {
  getIO().to(`company:${companyId}`).emit(event, payload);
}
