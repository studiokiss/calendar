import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';

describe('Health Endpoints', () => {
  const app = createApp();

  describe('GET /health', () => {
    it('should return health response structure', async () => {
      const res = await request(app).get('/health');

      // Health endpoint should respond with JSON
      expect([200, 503]).toContain(res.status);
      expect(res.body.status).toBeDefined();
      expect(res.body.timestamp).toBeDefined();
      expect(res.body.uptime).toBeGreaterThan(0);
    });

    it('should not expose memory usage', async () => {
      const res = await request(app).get('/health');

      expect(res.body.memory).toBeUndefined();
    });
  });

  describe('GET /ready', () => {
    it('should respond to readiness probe', async () => {
      const res = await request(app).get('/ready');

      // Ready endpoint should respond
      expect([200, 503]).toContain(res.status);
    });
  });

  describe('GET /live', () => {
    it('should return OK when alive', async () => {
      const res = await request(app).get('/live');

      // Liveness probe should always succeed if process is running
      expect(res.status).toBe(200);
      expect(res.text).toBe('OK');
    });
  });
});
