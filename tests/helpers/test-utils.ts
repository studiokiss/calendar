import { createApp } from '../../src/app.js';
import type { Express } from 'express';

export function createTestApp(): Express {
  process.env.NODE_ENV = 'test';
  return createApp();
}

export function generateTestId(): string {
  return crypto.randomUUID();
}
