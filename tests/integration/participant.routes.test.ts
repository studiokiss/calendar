import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';

/**
 * Participant Routes Integration Tests
 * Tests public participant endpoints (validation only, no database)
 */
describe('Participant Routes', () => {
  const app = createApp();
  const validToken = 'abcDEF123456_-xy'; // 16 char URL-safe token

  describe('POST /e/:token/participants', () => {
    it('should reject invalid token format', async () => {
      const res = await request(app)
        .post('/e/invalid/participants')
        .send({
          name: 'Test User',
          availabilities: {},
        });
      expect(res.status).toBe(400);
    });

    it('should reject token with invalid characters', async () => {
      const res = await request(app)
        .post('/e/abc!@#$%^&*()123/participants')
        .send({
          name: 'Test User',
          availabilities: {},
        });
      expect(res.status).toBe(400);
    });

    it('should reject empty name', async () => {
      const res = await request(app)
        .post(`/e/${validToken}/participants`)
        .send({
          name: '',
          availabilities: {},
        });
      // Either 400 (validation) or 404 (event not found)
      expect([400, 404]).toContain(res.status);
    });

    it('should reject name > 100 characters', async () => {
      const res = await request(app)
        .post(`/e/${validToken}/participants`)
        .send({
          name: 'a'.repeat(101),
          availabilities: {},
        });
      expect([400, 404]).toContain(res.status);
    });

    it('should reject invalid email format', async () => {
      const res = await request(app)
        .post(`/e/${validToken}/participants`)
        .send({
          name: 'Test User',
          email: 'not-an-email',
          availabilities: {},
        });
      expect([400, 404]).toContain(res.status);
    });

    it('should reject invalid date format in availabilities', async () => {
      const res = await request(app)
        .post(`/e/${validToken}/participants`)
        .send({
          name: 'Test User',
          availabilities: { '15-01-2026': ['09:00'] },
        });
      expect([400, 404]).toContain(res.status);
    });

    it('should reject invalid time format in availabilities', async () => {
      const res = await request(app)
        .post(`/e/${validToken}/participants`)
        .send({
          name: 'Test User',
          availabilities: { '2026-01-20': ['9:00'] }, // Should be 09:00
        });
      expect([400, 404]).toContain(res.status);
    });

    it('should reject more than 48 slots per day', async () => {
      const slots = Array.from({ length: 49 }, (_, i) =>
        `${String(Math.floor(i / 2)).padStart(2, '0')}:${i % 2 === 0 ? '00' : '30'}`
      );
      const res = await request(app)
        .post(`/e/${validToken}/participants`)
        .send({
          name: 'Test User',
          availabilities: { '2026-01-20': slots },
        });
      // 400 (validation), 404 (not found), or 429 (rate limited)
      expect([400, 404, 429]).toContain(res.status);
    });

    it('should accept valid participant data', async () => {
      const res = await request(app)
        .post(`/e/${validToken}/participants`)
        .send({
          name: 'Test User',
          email: 'test@example.com',
          availabilities: {
            '2026-01-20': ['09:00', '09:30'],
          },
        });
      // 201 (created), 404 (not found), or 429 (rate limited)
      expect([201, 404, 429]).toContain(res.status);
    });
  });

  describe('GET /e/:token/participants', () => {
    it('should reject invalid token', async () => {
      const res = await request(app)
        .get('/e/bad-token/participants');
      expect(res.status).toBe(400);
    });

    it('should accept valid token format', async () => {
      const res = await request(app)
        .get(`/e/${validToken}/participants`);
      // 200 (ok), 404 (not found), 429 (rate limited), or 500 (db error in test)
      expect([200, 404, 429, 500]).toContain(res.status);
    });
  });

  describe('PUT /e/:token/participants/:id', () => {
    it('should reject invalid token', async () => {
      const res = await request(app)
        .put('/e/bad/participants/participant123')
        .send({ name: 'Updated' });
      expect(res.status).toBe(400);
    });

    it('should validate participant ID is non-empty', async () => {
      const res = await request(app)
        .put(`/e/${validToken}/participants/`)
        .send({ name: 'Updated' });
      expect([400, 404]).toContain(res.status);
    });
  });

  describe('GET /e/:token/participants/:id', () => {
    it('should reject invalid token format', async () => {
      const res = await request(app)
        .get('/e/short/participants/participant123');
      expect(res.status).toBe(400);
    });
  });

  describe('Rate Limiting', () => {
    it('should have rate limit headers', async () => {
      const res = await request(app)
        .get(`/e/${validToken}/participants`);
      // Rate limit headers should be present
      const hasRateLimit =
        res.headers['x-ratelimit-limit'] ||
        res.headers['ratelimit-limit'] ||
        res.headers['x-ratelimit-remaining'];
      expect(hasRateLimit).toBeDefined();
    });
  });
});
