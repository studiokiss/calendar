import { describe, it, expect } from 'vitest';
import { sanitizeHtml, truncate, slugify } from '../../../src/shared/utils/string.js';

describe('String Utilities', () => {
  describe('sanitizeHtml', () => {
    it('should escape HTML special characters', () => {
      expect(sanitizeHtml('<script>alert("xss")</script>')).toBe(
        '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;'
      );
    });

    it('should escape ampersands', () => {
      expect(sanitizeHtml('foo & bar')).toBe('foo &amp; bar');
    });

    it('should escape single quotes', () => {
      expect(sanitizeHtml("it's")).toBe('it&#x27;s');
    });

    it('should escape greater/less than', () => {
      expect(sanitizeHtml('a < b > c')).toBe('a &lt; b &gt; c');
    });

    it('should handle empty string', () => {
      expect(sanitizeHtml('')).toBe('');
    });

    it('should handle strings without special chars', () => {
      expect(sanitizeHtml('Hello World')).toBe('Hello World');
    });
  });

  describe('truncate', () => {
    it('should not truncate short strings', () => {
      expect(truncate('Hello', 10)).toBe('Hello');
    });

    it('should truncate long strings and add ellipsis', () => {
      expect(truncate('Hello World!', 10)).toBe('Hello W...');
    });

    it('should handle exact length', () => {
      expect(truncate('Hello', 5)).toBe('Hello');
    });

    it('should handle length just under max', () => {
      expect(truncate('Hello', 6)).toBe('Hello');
    });

    it('should handle very short maxLength', () => {
      expect(truncate('Hello World', 5)).toBe('He...');
    });

    it('should handle empty string', () => {
      expect(truncate('', 10)).toBe('');
    });
  });

  describe('slugify', () => {
    it('should convert to lowercase', () => {
      expect(slugify('Hello World')).toBe('hello-world');
    });

    it('should replace spaces with hyphens', () => {
      expect(slugify('foo bar baz')).toBe('foo-bar-baz');
    });

    it('should remove special characters', () => {
      expect(slugify('Hello! @World#')).toBe('hello-world');
    });

    it('should trim whitespace', () => {
      expect(slugify('  hello world  ')).toBe('hello-world');
    });

    it('should collapse multiple hyphens', () => {
      expect(slugify('foo---bar')).toBe('foo-bar');
    });

    it('should collapse multiple spaces', () => {
      expect(slugify('foo   bar')).toBe('foo-bar');
    });

    it('should remove leading/trailing hyphens', () => {
      expect(slugify('-hello-world-')).toBe('hello-world');
    });

    it('should handle underscores', () => {
      expect(slugify('foo_bar_baz')).toBe('foo-bar-baz');
    });

    it('should handle empty string', () => {
      expect(slugify('')).toBe('');
    });

    it('should handle French accents (remove them)', () => {
      expect(slugify('Réunion équipe')).toBe('runion-quipe');
    });
  });
});
