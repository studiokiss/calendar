import { describe, it, expect } from 'vitest';
import {
  createEventSchema,
  updateEventSchema,
  eventIdSchema,
  shareTokenSchema,
  paginationSchema,
  isValidWebhookUrl,
} from '../../../src/features/event/event.validators.js';

describe('Event Validators', () => {
  describe('isValidWebhookUrl (SSRF Protection)', () => {
    it('should allow valid external URLs', () => {
      expect(isValidWebhookUrl('https://example.com/webhook')).toBe(true);
      expect(isValidWebhookUrl('https://api.slack.com/hooks/123')).toBe(true);
      expect(isValidWebhookUrl('http://external-service.io/notify')).toBe(true);
    });

    it('should allow null/undefined (optional field)', () => {
      expect(isValidWebhookUrl(null)).toBe(true);
      expect(isValidWebhookUrl(undefined)).toBe(true);
    });

    it('should block localhost', () => {
      expect(isValidWebhookUrl('http://localhost/api')).toBe(false);
      expect(isValidWebhookUrl('http://localhost:3000/api')).toBe(false);
      expect(isValidWebhookUrl('https://localhost/webhook')).toBe(false);
    });

    it('should block 127.0.0.1', () => {
      expect(isValidWebhookUrl('http://127.0.0.1/api')).toBe(false);
      expect(isValidWebhookUrl('http://127.0.0.1:8080/webhook')).toBe(false);
    });

    it('should block private IPv4 ranges (10.x.x.x)', () => {
      expect(isValidWebhookUrl('http://10.0.0.1/api')).toBe(false);
      expect(isValidWebhookUrl('http://10.255.255.255/webhook')).toBe(false);
    });

    it('should block private IPv4 ranges (192.168.x.x)', () => {
      expect(isValidWebhookUrl('http://192.168.0.1/api')).toBe(false);
      expect(isValidWebhookUrl('http://192.168.1.100/webhook')).toBe(false);
    });

    it('should block private IPv4 ranges (172.16-31.x.x)', () => {
      expect(isValidWebhookUrl('http://172.16.0.1/api')).toBe(false);
      expect(isValidWebhookUrl('http://172.20.5.10/webhook')).toBe(false);
      expect(isValidWebhookUrl('http://172.31.255.255/api')).toBe(false);
    });

    it('should block link-local addresses (169.254.x.x)', () => {
      expect(isValidWebhookUrl('http://169.254.0.1/api')).toBe(false);
      expect(isValidWebhookUrl('http://169.254.169.254/metadata')).toBe(false);
    });

    it('should block .local domains', () => {
      expect(isValidWebhookUrl('http://myserver.local/api')).toBe(false);
      expect(isValidWebhookUrl('http://internal.local:8080/webhook')).toBe(false);
    });

    it('should block 0.0.0.0', () => {
      expect(isValidWebhookUrl('http://0.0.0.0/api')).toBe(false);
    });

    it('should block IPv6 loopback', () => {
      expect(isValidWebhookUrl('http://[::1]/api')).toBe(false);
    });

    it('should block IPv6 link-local (fe80::)', () => {
      expect(isValidWebhookUrl('http://[fe80::1]/api')).toBe(false);
    });

    it('should block IPv6 unique local (fc00::/fd00::)', () => {
      expect(isValidWebhookUrl('http://[fc00::1]/api')).toBe(false);
      expect(isValidWebhookUrl('http://[fd00::1]/api')).toBe(false);
    });

    it('should reject malformed URLs', () => {
      expect(isValidWebhookUrl('not-a-url')).toBe(false);
    });

    it('should allow valid URL syntax for non-http protocols', () => {
      // isValidWebhookUrl only checks for private IPs, not protocol
      // The .url() Zod validator would reject these before this check
      expect(isValidWebhookUrl('ftp://example.com')).toBe(true);
    });
  });

  describe('createEventSchema', () => {
    const validEvent = {
      title: 'Team Meeting',
      description: 'Weekly sync',
      dates: ['2026-01-15', '2026-01-16'],
      timeStart: '09:00',
      timeEnd: '18:00',
    };

    it('should validate a correct event', () => {
      const result = createEventSchema.safeParse(validEvent);
      expect(result.success).toBe(true);
    });

    it('should require title', () => {
      const result = createEventSchema.safeParse({ ...validEvent, title: '' });
      expect(result.success).toBe(false);
    });

    it('should reject title > 200 chars', () => {
      const result = createEventSchema.safeParse({ ...validEvent, title: 'a'.repeat(201) });
      expect(result.success).toBe(false);
    });

    it('should sanitize title (trim + remove control chars)', () => {
      const result = createEventSchema.safeParse({ ...validEvent, title: '  Test\x00Title  ' });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.title).toBe('TestTitle');
      }
    });

    it('should require at least one date', () => {
      const result = createEventSchema.safeParse({ ...validEvent, dates: [] });
      expect(result.success).toBe(false);
    });

    it('should reject more than 31 dates', () => {
      const dates = Array.from({ length: 32 }, (_, i) => `2026-01-${String(i + 1).padStart(2, '0')}`);
      const result = createEventSchema.safeParse({ ...validEvent, dates });
      expect(result.success).toBe(false);
    });

    it('should validate date format YYYY-MM-DD', () => {
      const result = createEventSchema.safeParse({ ...validEvent, dates: ['2026-1-15'] });
      expect(result.success).toBe(false);
    });

    it('should validate time format HH:MM', () => {
      const result = createEventSchema.safeParse({ ...validEvent, timeStart: '9:00' });
      expect(result.success).toBe(false);
    });

    it('should reject invalid time values', () => {
      const result = createEventSchema.safeParse({ ...validEvent, timeStart: '25:00' });
      expect(result.success).toBe(false);
    });

    it('should parse JSON string dates from form', () => {
      const result = createEventSchema.safeParse({
        ...validEvent,
        dates: JSON.stringify(['2026-01-15', '2026-01-16']),
      });
      expect(result.success).toBe(true);
    });

    it('should reject oversized JSON dates (DoS protection)', () => {
      const hugeJson = JSON.stringify(Array(1000).fill('2026-01-15'));
      const result = createEventSchema.safeParse({ ...validEvent, dates: hugeJson });
      expect(result.success).toBe(false);
    });

    it('should accept valid webhook URL', () => {
      const result = createEventSchema.safeParse({
        ...validEvent,
        webhookUrl: 'https://example.com/webhook',
      });
      expect(result.success).toBe(true);
    });

    it('should reject private webhook URL (SSRF)', () => {
      const result = createEventSchema.safeParse({
        ...validEvent,
        webhookUrl: 'http://localhost:3000/hook',
      });
      expect(result.success).toBe(false);
    });
  });

  describe('updateEventSchema', () => {
    it('should allow partial updates', () => {
      const result = updateEventSchema.safeParse({ title: 'New Title' });
      expect(result.success).toBe(true);
    });

    it('should allow empty object', () => {
      const result = updateEventSchema.safeParse({});
      expect(result.success).toBe(true);
    });
  });

  describe('eventIdSchema', () => {
    it('should accept valid 32-char hex ID', () => {
      const result = eventIdSchema.safeParse({ id: 'a'.repeat(32) });
      expect(result.success).toBe(true);
    });

    it('should reject non-hex characters', () => {
      const result = eventIdSchema.safeParse({ id: 'g'.repeat(32) });
      expect(result.success).toBe(false);
    });

    it('should reject wrong length', () => {
      const result = eventIdSchema.safeParse({ id: 'a'.repeat(31) });
      expect(result.success).toBe(false);
    });
  });

  describe('shareTokenSchema', () => {
    it('should accept valid 16-char URL-safe token', () => {
      const result = shareTokenSchema.safeParse({ token: 'abcDEF123456_-xy' });
      expect(result.success).toBe(true);
    });

    it('should reject wrong length', () => {
      const result = shareTokenSchema.safeParse({ token: 'abc123' });
      expect(result.success).toBe(false);
    });

    it('should reject invalid characters', () => {
      const result = shareTokenSchema.safeParse({ token: 'abc!@#$%^&*()123' });
      expect(result.success).toBe(false);
    });
  });

  describe('paginationSchema', () => {
    it('should use defaults when empty', () => {
      const result = paginationSchema.safeParse({});
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.page).toBe(1);
        expect(result.data.limit).toBe(20);
      }
    });

    it('should coerce string numbers', () => {
      const result = paginationSchema.safeParse({ page: '5', limit: '50' });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.page).toBe(5);
        expect(result.data.limit).toBe(50);
      }
    });

    it('should reject page < 1', () => {
      const result = paginationSchema.safeParse({ page: 0 });
      expect(result.success).toBe(false);
    });

    it('should reject limit > 100', () => {
      const result = paginationSchema.safeParse({ limit: 101 });
      expect(result.success).toBe(false);
    });
  });
});
