import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { isExpired, addDays, formatISO, parseISO } from '../../../src/shared/utils/date.js';

describe('Date Utilities', () => {
  describe('isExpired', () => {
    beforeEach(() => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-01-15T12:00:00Z'));
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('should return true for past date', () => {
      const pastDate = new Date('2026-01-14T12:00:00Z');
      expect(isExpired(pastDate)).toBe(true);
    });

    it('should return false for future date', () => {
      const futureDate = new Date('2026-01-16T12:00:00Z');
      expect(isExpired(futureDate)).toBe(false);
    });

    it('should return false for null', () => {
      expect(isExpired(null)).toBe(false);
    });

    it('should return false for undefined', () => {
      expect(isExpired(undefined)).toBe(false);
    });

    it('should return true for date exactly in the past', () => {
      const pastDate = new Date('2026-01-15T11:59:59Z');
      expect(isExpired(pastDate)).toBe(true);
    });
  });

  describe('addDays', () => {
    it('should add positive days', () => {
      const date = new Date('2026-01-15T12:00:00Z');
      const result = addDays(date, 5);
      expect(result.toISOString()).toBe('2026-01-20T12:00:00.000Z');
    });

    it('should subtract negative days', () => {
      const date = new Date('2026-01-15T12:00:00Z');
      const result = addDays(date, -5);
      expect(result.toISOString()).toBe('2026-01-10T12:00:00.000Z');
    });

    it('should handle zero days', () => {
      const date = new Date('2026-01-15T12:00:00Z');
      const result = addDays(date, 0);
      expect(result.toISOString()).toBe('2026-01-15T12:00:00.000Z');
    });

    it('should not mutate original date', () => {
      const date = new Date('2026-01-15T12:00:00Z');
      addDays(date, 5);
      expect(date.toISOString()).toBe('2026-01-15T12:00:00.000Z');
    });

    it('should handle month boundaries', () => {
      const date = new Date('2026-01-30T12:00:00Z');
      const result = addDays(date, 5);
      expect(result.toISOString()).toBe('2026-02-04T12:00:00.000Z');
    });

    it('should handle year boundaries', () => {
      const date = new Date('2025-12-30T12:00:00Z');
      const result = addDays(date, 5);
      expect(result.toISOString()).toBe('2026-01-04T12:00:00.000Z');
    });
  });

  describe('formatISO', () => {
    it('should format date as ISO string', () => {
      const date = new Date('2026-01-15T12:30:45.123Z');
      expect(formatISO(date)).toBe('2026-01-15T12:30:45.123Z');
    });
  });

  describe('parseISO', () => {
    it('should parse valid ISO string', () => {
      const result = parseISO('2026-01-15T12:30:45.123Z');
      expect(result.toISOString()).toBe('2026-01-15T12:30:45.123Z');
    });

    it('should parse date-only string', () => {
      const result = parseISO('2026-01-15');
      expect(result.getFullYear()).toBe(2026);
      expect(result.getMonth()).toBe(0); // January
      expect(result.getDate()).toBe(15);
    });

    it('should throw for invalid date string', () => {
      expect(() => parseISO('not-a-date')).toThrow('Invalid date string');
    });

    it('should throw for empty string', () => {
      expect(() => parseISO('')).toThrow('Invalid date string');
    });
  });
});
