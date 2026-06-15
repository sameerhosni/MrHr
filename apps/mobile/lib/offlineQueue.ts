import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from './api';

/**
 * BRD §FR-D.08 — Offline Check-In Queue.
 * Persists pending check-in / check-out attempts when the API is unreachable
 * and replays them once connectivity returns. Idempotency keys + capturedAt
 * timestamps mean the server reconciles to the original attempt time even
 * if sync happens hours later. Max queue size is 50 events.
 */

const STORAGE_KEY = 'availo_offline_queue';
const MAX_QUEUE = 50;

export type QueuedCheckIn = {
  type: 'check-in';
  idempotencyKey: string;
  capturedAt: string;
  body: {
    shiftId?: string;
    latitude?: number;
    longitude?: number;
    biometricVerified?: boolean;
  };
};

export type QueuedCheckOut = {
  type: 'check-out';
  idempotencyKey: string;
  capturedAt: string;
  body: {
    attendanceId: string;
    latitude?: number;
    longitude?: number;
  };
};

export type QueuedEvent = QueuedCheckIn | QueuedCheckOut;

function genId() {
  // 24-char alphanumeric. Uniform enough across devices, cheap to generate.
  return (
    Math.random().toString(36).slice(2, 14) + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
  );
}

async function readQueue(): Promise<QueuedEvent[]> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeQueue(items: QueuedEvent[]) {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(-MAX_QUEUE)));
}

export async function getPendingCount(): Promise<number> {
  return (await readQueue()).length;
}

export async function enqueueCheckIn(body: QueuedCheckIn['body']): Promise<QueuedCheckIn> {
  const queue = await readQueue();
  const event: QueuedCheckIn = {
    type: 'check-in',
    idempotencyKey: genId(),
    capturedAt: new Date().toISOString(),
    body,
  };
  queue.push(event);
  await writeQueue(queue);
  return event;
}

export async function enqueueCheckOut(body: QueuedCheckOut['body']): Promise<QueuedCheckOut> {
  const queue = await readQueue();
  const event: QueuedCheckOut = {
    type: 'check-out',
    idempotencyKey: genId(),
    capturedAt: new Date().toISOString(),
    body,
  };
  queue.push(event);
  await writeQueue(queue);
  return event;
}

/**
 * Try to send each queued event in FIFO order. Stops on the first network
 * error so we don't burn through retries when offline. Removes events
 * that succeed (or 4xx out — those will never succeed on retry).
 */
export async function syncQueue(): Promise<{ synced: number; remaining: number }> {
  const queue = await readQueue();
  if (queue.length === 0) return { synced: 0, remaining: 0 };

  let synced = 0;
  const remaining: QueuedEvent[] = [];

  for (let i = 0; i < queue.length; i++) {
    const event = queue[i]!;
    const path = event.type === 'check-in' ? '/api/attendance/check-in' : '/api/attendance/check-out';
    try {
      await api(path, {
        method: 'POST',
        body: JSON.stringify({
          ...event.body,
          idempotencyKey: event.idempotencyKey,
          capturedAt: event.capturedAt,
        }),
      });
      synced += 1;
    } catch (e: any) {
      const msg = String(e?.message ?? '');
      const isNetwork = /Network request failed|fetch|TypeError/i.test(msg);
      if (isNetwork) {
        // Stop syncing — keep this and everything after for the next attempt.
        remaining.push(...queue.slice(i));
        break;
      }
      // 4xx / 5xx (other than network) — drop the event so we don't loop forever.
      // The API audit log captured the attempt server-side if it reached us.
    }
  }

  await writeQueue(remaining);
  return { synced, remaining: remaining.length };
}

export async function clearQueue() {
  await AsyncStorage.removeItem(STORAGE_KEY);
}
