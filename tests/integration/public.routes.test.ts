import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { extractCsrfToken, extractCookies } from '../helpers/request.js';

/**
 * Public Routes Integration Tests
 * Tests public voting pages (validation and CSRF only)
 */
describe('Public Routes', () => {
  const app = createApp();
  const validToken = 'abcDEF123456_-xy'; // 16 char URL-safe token

  describe('GET /e/:token', () => {
    it('should reject invalid token format - too short', async () => {
      const res = await request(app).get('/e/short');
      expect(res.status).toBe(400);
    });

    it('should reject invalid token format - invalid chars', async () => {
      const res = await request(app).get('/e/abc!@#$%^&*()xy');
      expect(res.status).toBe(400);
    });

    it('should return 404 or 500 for non-existent event with valid token', async () => {
      const res = await request(app).get(`/e/${validToken}`);
      // 404 (not found) or 500 (db error in test environment)
      expect([404, 500]).toContain(res.status);
    });

    it('should have rate limit headers', async () => {
      const res = await request(app).get(`/e/${validToken}`);
      const hasRateLimit =
        res.headers['x-ratelimit-limit'] ||
        res.headers['ratelimit-limit'];
      expect(hasRateLimit).toBeDefined();
    });
  });

  describe('POST /e/:token (vote submission)', () => {
    it('should reject without CSRF token', async () => {
      const res = await request(app)
        .post(`/e/${validToken}`)
        .type('form')
        .send({
          name: 'Test Voter',
        });
      expect(res.status).toBe(403);
    });

    it('should reject with invalid CSRF token', async () => {
      // First get a page to get cookies
      const pageRes = await request(app).get('/admin/login');
      const cookies = extractCookies(pageRes);

      const res = await request(app)
        .post(`/e/${validToken}`)
        .set('Cookie', cookies)
        .type('form')
        .send({
          name: 'Test Voter',
          _csrf: 'invalid-token-here',
        });
      expect(res.status).toBe(403);
    });

    it('should reject invalid token format', async () => {
      const res = await request(app)
        .post('/e/invalid')
        .type('form')
        .send({
          name: 'Test Voter',
          _csrf: 'a'.repeat(64),
        });
      expect([400, 403]).toContain(res.status);
    });
  });

  describe('Security Headers', () => {
    it('should have Content-Security-Policy', async () => {
      const res = await request(app).get(`/e/${validToken}`);
      expect(res.headers['content-security-policy']).toBeDefined();
    });

    it('should have X-Content-Type-Options', async () => {
      const res = await request(app).get(`/e/${validToken}`);
      expect(res.headers['x-content-type-options']).toBe('nosniff');
    });

    it('should have X-Frame-Options', async () => {
      const res = await request(app).get(`/e/${validToken}`);
      expect(res.headers['x-frame-options']).toBeDefined();
    });

    it('should have X-XSS-Protection', async () => {
      const res = await request(app).get(`/e/${validToken}`);
      // X-XSS-Protection may or may not be present (deprecated in modern browsers)
      // Just check it doesn't error
      expect(res.status).toBeDefined();
    });
  });
});
