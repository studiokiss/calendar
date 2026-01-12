import { describe, it, expect } from 'vitest';
import { parseDatesFromDb, safeJsonParse } from '../../../src/shared/utils/json.js';

describe('JSON Utilities', () => {
  describe('parseDatesFromDb', () => {
    it('should parse valid date array', () => {
      const json = JSON.stringify(['2026-01-15', '2026-01-16', '2026-01-17']);
      expect(parseDatesFromDb(json)).toEqual(['2026-01-15', '2026-01-16', '2026-01-17']);
    });

    it('should return empty array for invalid JSON', () => {
      expect(parseDatesFromDb('not json')).toEqual([]);
    });

    it('should return empty array for invalid date format', () => {
      const json = JSON.stringify(['15-01-2026', '16-01-2026']);
      expect(parseDatesFromDb(json)).toEqual([]);
    });

    it('should return empty array for non-array', () => {
      expect(parseDatesFromDb(JSON.stringify({ date: '2026-01-15' }))).toEqual([]);
    });

    it('should return empty array for oversized input (DoS protection)', () => {
      const hugeDates = Array(100).fill('2026-01-15');
      const hugeJson = JSON.stringify(hugeDates).repeat(100);
      expect(parseDatesFromDb(hugeJson)).toEqual([]);
    });

    it('should return empty array for more than 31 dates', () => {
      const dates = Array.from({ length: 32 }, (_, i) =>
        `2026-01-${String(i + 1).padStart(2, '0')}`
      );
      expect(parseDatesFromDb(JSON.stringify(dates))).toEqual([]);
    });

    it('should accept exactly 31 dates', () => {
      const dates = Array.from({ length: 31 }, (_, i) =>
        `2026-01-${String(i + 1).padStart(2, '0')}`
      );
      expect(parseDatesFromDb(JSON.stringify(dates))).toEqual(dates);
    });

    it('should return empty array for empty string', () => {
      expect(parseDatesFromDb('')).toEqual([]);
    });

    it('should parse empty array', () => {
      expect(parseDatesFromDb('[]')).toEqual([]);
    });

    it('should reject mixed valid/invalid dates', () => {
      const json = JSON.stringify(['2026-01-15', 'invalid', '2026-01-16']);
      expect(parseDatesFromDb(json)).toEqual([]);
    });
  });

  describe('safeJsonParse', () => {
    it('should parse valid JSON', () => {
      const result = safeJsonParse<{ name: string }>('{"name": "test"}');
      expect(result).toEqual({ name: 'test' });
    });

    it('should return null for invalid JSON', () => {
      expect(safeJsonParse('not json')).toBeNull();
    });

    it('should return null for oversized input (default 10KB)', () => {
      const huge = JSON.stringify({ data: 'x'.repeat(15000) });
      expect(safeJsonParse(huge)).toBeNull();
    });

    it('should respect custom maxSize', () => {
      // JSON.stringify adds overhead: {"data":"xxx..."} = 10 chars + content
      const small = JSON.stringify({ data: 'x'.repeat(100) });
      // The resulting string is ~113 chars, so limit of 100 should reject it
      expect(safeJsonParse(small, 100)).toBeNull();
    });

    it('should accept input within custom maxSize', () => {
      const small = JSON.stringify({ a: 1 });
      expect(safeJsonParse(small, 100)).toEqual({ a: 1 });
    });

    it('should parse arrays', () => {
      expect(safeJsonParse<number[]>('[1, 2, 3]')).toEqual([1, 2, 3]);
    });

    it('should parse strings', () => {
      expect(safeJsonParse<string>('"hello"')).toBe('hello');
    });

    it('should parse numbers', () => {
      expect(safeJsonParse<number>('42')).toBe(42);
    });

    it('should parse booleans', () => {
      expect(safeJsonParse<boolean>('true')).toBe(true);
    });

    it('should parse null', () => {
      expect(safeJsonParse<null>('null')).toBeNull();
    });

    it('should handle empty string', () => {
      expect(safeJsonParse('')).toBeNull();
    });
  });
});
