import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { extractCsrfToken, extractCookies } from '../helpers/request.js';

describe('Auth Routes Integration', () => {
  const app = createApp();

  describe('GET /admin/login', () => {
    it('should render login page', async () => {
      const res = await request(app).get('/admin/login');

      expect(res.status).toBe(200);
      expect(res.text).toContain('Administration');
      expect(res.text).toContain('_csrf');
    });

    it('should include CSRF token', async () => {
      const res = await request(app).get('/admin/login');
      const csrfToken = extractCsrfToken(res.text);

      expect(csrfToken).toBeDefined();
      expect(csrfToken).toHaveLength(64);
    });

    it('should set CSRF cookie', async () => {
      const res = await request(app).get('/admin/login');
      const cookies = extractCookies(res);

      expect(cookies.some(c => c.includes('_csrf'))).toBe(true);
    });
  });

  describe('POST /admin/login', () => {
    it('should reject request without CSRF token', async () => {
      const res = await request(app)
        .post('/admin/login')
        .send({
          username: 'admin',
          password: 'password',
        });

      expect(res.status).toBe(403);
    });

    it('should reject invalid CSRF token', async () => {
      const pageRes = await request(app).get('/admin/login');
      const cookies = extractCookies(pageRes);

      const res = await request(app)
        .post('/admin/login')
        .set('Cookie', cookies)
        .send({
          username: 'admin',
          password: 'password',
          _csrf: 'invalid-token',
        });

      expect(res.status).toBe(403);
    });
  });

  describe('Protected routes', () => {
    it('should require authentication for dashboard', async () => {
      const res = await request(app).get('/admin/dashboard');

      // Should redirect to login or return 401
      expect([302, 401]).toContain(res.status);
    });

    it('should require authentication for events list', async () => {
      const res = await request(app).get('/admin/events');

      expect([302, 401]).toContain(res.status);
    });
  });
});
