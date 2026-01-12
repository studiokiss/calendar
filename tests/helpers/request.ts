import request from 'supertest';
import type { Express } from 'express';

export function createTestRequest(app: Express) {
  return request(app);
}

export function extractCsrfToken(html: string): string | null {
  const match = html.match(/name="_csrf"\s+value="([^"]+)"/);
  return match ? match[1] : null;
}

export function extractCookies(response: request.Response): string[] {
  const setCookie = response.headers['set-cookie'];
  if (Array.isArray(setCookie)) {
    return setCookie;
  }
  return setCookie ? [setCookie] : [];
}
