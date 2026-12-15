import { randomBytes, randomUUID } from 'crypto';

export function generateId(): string {
  return randomUUID().replace(/-/g, '');
}

export function generateShareToken(length = 16): string {
  return randomBytes(length).toString('base64url').slice(0, length);
}

export function generateWebhookSecret(): string {
  return randomBytes(32).toString('hex');
}

// 32 caractères hex : même format que le backfill SQL hex(randomblob(16))
export function generateEditToken(): string {
  return randomBytes(16).toString('hex');
}

export function generateSessionId(): string {
  return randomBytes(32).toString('hex');
}

export function generateApiKey(): string {
  return randomBytes(32).toString('base64url');
}

export function generateCsrfToken(): string {
  return randomBytes(32).toString('hex');
}
