import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { extractCsrfToken, extractCookies } from '../helpers/request.js';

describe('CSRF Protection', () => {
  const app = createApp();

  describe('Login CSRF', () => {
    it('should reject login without CSRF token', async () => {
      const res = await request(app)
        .post('/admin/login')
        .send({
          username: 'admin',
          password: 'password',
        });

      expect(res.status).toBe(403);
    });

    it('should reject login with invalid CSRF token', async () => {
      const pageRes = await request(app).get('/admin/login');
      const cookies = extractCookies(pageRes);

      const res = await request(app)
        .post('/admin/login')
        .set('Cookie', cookies)
        .send({
          username: 'admin',
          password: 'password',
          _csrf: 'invalid-csrf-token',
        });

      expect(res.status).toBe(403);
    });

    it('should reject login with tampered CSRF token', async () => {
      const pageRes = await request(app).get('/admin/login');
      const csrfToken = extractCsrfToken(pageRes.text);
      const cookies = extractCookies(pageRes);

      // Tamper with the token
      const tamperedToken = csrfToken?.slice(0, -1) + 'x';

      const res = await request(app)
        .post('/admin/login')
        .set('Cookie', cookies)
        .send({
          username: 'admin',
          password: 'password',
          _csrf: tamperedToken,
        });

      expect(res.status).toBe(403);
    });
  });

  describe('CSRF token handling', () => {
    it('should generate 64-character hex CSRF token', async () => {
      const res = await request(app).get('/admin/login');
      const csrfToken = extractCsrfToken(res.text);

      expect(csrfToken).toHaveLength(64);
      expect(csrfToken).toMatch(/^[a-f0-9]{64}$/);
    });

    it('should maintain CSRF token within same session', async () => {
      const res1 = await request(app).get('/admin/login');
      const token1 = extractCsrfToken(res1.text);
      const cookies = extractCookies(res1);

      const res2 = await request(app)
        .get('/admin/login')
        .set('Cookie', cookies);
      const token2 = extractCsrfToken(res2.text);

      // Token should be the same within the same session
      expect(token1).toBe(token2);
    });

    it('should generate different tokens for different sessions', async () => {
      const res1 = await request(app).get('/admin/login');
      const token1 = extractCsrfToken(res1.text);

      // Different session (no cookies)
      const res2 = await request(app).get('/admin/login');
      const token2 = extractCsrfToken(res2.text);

      // Tokens should be different for different sessions
      expect(token1).not.toBe(token2);
    });
  });

  describe('Public route CSRF', () => {
    it('should reject vote POST without CSRF token', async () => {
      // Using a fake token since we don't have a real event
      const res = await request(app)
        .post('/e/test1234567890ab')
        .send({
          name: 'Test User',
          availability: {},
        });

      expect(res.status).toBe(403);
    });
  });
});
