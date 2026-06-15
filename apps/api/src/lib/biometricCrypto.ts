import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { env } from '../config/env.js';

/**
 * AES-256-GCM at-rest encryption for biometric samples.
 *
 * BRD §19.3 — biometric data, even Authentica's required reference image,
 * is encrypted before it touches MongoDB. The wire format is a single
 * base64 string: <12-byte iv><16-byte authTag><ciphertext>.
 *
 * Key precedence:
 *   1. BIOMETRIC_ENCRYPTION_KEY env var (32-byte hex) — production
 *   2. sha256(JWT_ACCESS_SECRET) — dev / fallback so no extra config needed
 */

function key(): Buffer {
  if (env.BIOMETRIC_ENCRYPTION_KEY) {
    return Buffer.from(env.BIOMETRIC_ENCRYPTION_KEY, 'hex');
  }
  return createHash('sha256').update(env.JWT_ACCESS_SECRET).digest();
}

export function encryptSample(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(), iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([iv, authTag, enc]).toString('base64');
}

export function decryptSample(encoded: string): string {
  const buf = Buffer.from(encoded, 'base64');
  const iv = buf.subarray(0, 12);
  const authTag = buf.subarray(12, 28);
  const enc = buf.subarray(28);
  const decipher = createDecipheriv('aes-256-gcm', key(), iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(enc), decipher.final()]).toString('utf8');
}
