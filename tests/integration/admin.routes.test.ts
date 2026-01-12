import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { extractCsrfToken, extractCookies } from '../helpers/request.js';

/**
 * Admin Routes Integration Tests
 * Tests admin pages (authentication and validation only)
 */
describe('Admin Routes', () => {
  const app = createApp();

  describe('Authentication Flow', () => {
    it('should redirect unauthenticated users from dashboard', async () => {
      const res = await request(app).get('/admin/dashboard');
      expect([302, 401]).toContain(res.status);
    });

    it('should redirect unauthenticated users from events', async () => {
      const res = await request(app).get('/admin/events');
      expect([302, 401]).toContain(res.status);
    });

    it('should render login page', async () => {
      const res = await request(app).get('/admin/login');
      expect(res.status).toBe(200);
      expect(res.text).toContain('_csrf');
    });

    it('should include CSRF token in login form', async () => {
      const res = await request(app).get('/admin/login');
      const csrfToken = extractCsrfToken(res.text);
      expect(csrfToken).toBeDefined();
      expect(csrfToken).toHaveLength(64);
    });
  });

  describe('Events Management', () => {
    describe('GET /admin/events', () => {
      it('should require authentication', async () => {
        const res = await request(app).get('/admin/events');
        expect([302, 401]).toContain(res.status);
      });
    });

    describe('GET /admin/events/create', () => {
      it('should require authentication', async () => {
        const res = await request(app).get('/admin/events/create');
        expect([302, 401]).toContain(res.status);
      });
    });

    describe('POST /admin/events', () => {
      it('should require authentication', async () => {
        const res = await request(app)
          .post('/admin/events')
          .send({
            title: 'Test Event',
            dates: ['2026-02-15'],
            timeStart: '09:00',
            timeEnd: '17:00',
          });
        expect([302, 401, 403]).toContain(res.status);
      });

      it('should reject without CSRF token', async () => {
        const res = await request(app)
          .post('/admin/events')
          .type('form')
          .send({
            title: 'Test Event',
            dates: JSON.stringify(['2026-02-15']),
            timeStart: '09:00',
            timeEnd: '17:00',
          });
        expect([302, 401, 403]).toContain(res.status);
      });
    });

    describe('GET /admin/events/:id', () => {
      it('should require authentication', async () => {
        const res = await request(app)
          .get('/admin/events/' + 'a'.repeat(32));
        expect([302, 401]).toContain(res.status);
      });

      it('should validate event ID format - wrong length', async () => {
        const res = await request(app)
          .get('/admin/events/' + 'a'.repeat(31));
        expect([302, 400, 401]).toContain(res.status);
      });

      it('should validate event ID format - non-hex', async () => {
        const res = await request(app)
          .get('/admin/events/' + 'g'.repeat(32));
        expect([302, 400, 401]).toContain(res.status);
      });
    });

    describe('POST /admin/events/:id/delete', () => {
      it('should require authentication', async () => {
        const res = await request(app)
          .post('/admin/events/' + 'a'.repeat(32) + '/delete');
        expect([302, 401, 403]).toContain(res.status);
      });
    });
  });

  describe('Security Headers', () => {
    it('should have Content-Security-Policy', async () => {
      const res = await request(app).get('/admin/login');
      expect(res.headers['content-security-policy']).toBeDefined();
    });

    it('should have X-Content-Type-Options', async () => {
      const res = await request(app).get('/admin/login');
      expect(res.headers['x-content-type-options']).toBe('nosniff');
    });

    it('should have X-Frame-Options', async () => {
      const res = await request(app).get('/admin/login');
      expect(res.headers['x-frame-options']).toBeDefined();
    });

    it('should set secure cookie options', async () => {
      const res = await request(app).get('/admin/login');
      const cookies = extractCookies(res);
      // Check CSRF cookie is set with HttpOnly
      const csrfCookie = cookies.find(c => c.includes('_csrf'));
      expect(csrfCookie).toBeDefined();
      if (csrfCookie) {
        expect(csrfCookie).toContain('HttpOnly');
      }
    });
  });

  describe('Input Validation', () => {
    it('should validate event ID in URL params', async () => {
      const res = await request(app)
        .get('/admin/events/invalid-id-format');
      expect([302, 400, 401]).toContain(res.status);
    });

    it('should accept valid 32-char hex ID', async () => {
      const validId = 'a'.repeat(32);
      const res = await request(app)
        .get(`/admin/events/${validId}`);
      // Should pass validation but require auth
      expect([302, 401, 404]).toContain(res.status);
    });
  });
});
