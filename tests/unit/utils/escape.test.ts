import { describe, it, expect } from 'vitest';
import {
  escapeHtml,
  escapeAttr,
  escapeJs,
  escapeUrl,
  stripHtml,
  sanitizeInput,
} from '../../../src/shared/utils/escape.js';

describe('Escape Utilities', () => {
  describe('escapeHtml', () => {
    it('should escape HTML special characters', () => {
      expect(escapeHtml('<script>alert("xss")</script>')).toBe(
        '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;'
      );
    });

    it('should escape ampersands', () => {
      expect(escapeHtml('foo & bar')).toBe('foo &amp; bar');
    });

    it('should escape single quotes', () => {
      expect(escapeHtml("it's")).toBe('it&#39;s');
    });

    it('should escape greater/less than', () => {
      expect(escapeHtml('a < b > c')).toBe('a &lt; b &gt; c');
    });

    it('should handle null', () => {
      expect(escapeHtml(null)).toBe('');
    });

    it('should handle undefined', () => {
      expect(escapeHtml(undefined)).toBe('');
    });

    it('should handle empty string', () => {
      expect(escapeHtml('')).toBe('');
    });

    it('should handle strings without special chars', () => {
      expect(escapeHtml('Hello World')).toBe('Hello World');
    });

    it('should handle complex XSS payloads', () => {
      const payload = '<img src=x onerror="alert(1)">';
      expect(escapeHtml(payload)).toBe(
        '&lt;img src=x onerror=&quot;alert(1)&quot;&gt;'
      );
    });
  });

  describe('escapeAttr', () => {
    it('should escape attribute values', () => {
      expect(escapeAttr('onclick="alert(1)"')).toBe(
        'onclick=&quot;alert(1)&quot;'
      );
    });

    it('should handle null', () => {
      expect(escapeAttr(null)).toBe('');
    });
  });

  describe('escapeJs', () => {
    it('should escape strings for JS context', () => {
      expect(escapeJs('Hello "World"')).toBe('"Hello \\"World\\""');
    });

    it('should handle null', () => {
      expect(escapeJs(null)).toBe('null');
    });

    it('should handle undefined', () => {
      expect(escapeJs(undefined)).toBe('null');
    });

    it('should handle strings with newlines', () => {
      expect(escapeJs('line1\nline2')).toBe('"line1\\nline2"');
    });

    it('should handle strings with backslashes', () => {
      expect(escapeJs('path\\to\\file')).toBe('"path\\\\to\\\\file"');
    });
  });

  describe('escapeUrl', () => {
    it('should allow valid https URLs', () => {
      expect(escapeUrl('https://example.com/path')).toBe('https://example.com/path');
    });

    it('should allow valid http URLs', () => {
      expect(escapeUrl('http://example.com/path')).toBe('http://example.com/path');
    });

    it('should block javascript: protocol', () => {
      expect(escapeUrl('javascript:alert(1)')).toBe('');
    });

    it('should block JavaScript: protocol (case insensitive)', () => {
      expect(escapeUrl('JavaScript:alert(1)')).toBe('');
    });

    it('should block data: protocol', () => {
      expect(escapeUrl('data:text/html,<script>alert(1)</script>')).toBe('');
    });

    it('should block vbscript: protocol', () => {
      expect(escapeUrl('vbscript:msgbox(1)')).toBe('');
    });

    it('should block protocol-relative URLs', () => {
      expect(escapeUrl('//evil.com/path')).toBe('');
    });

    it('should handle null', () => {
      expect(escapeUrl(null)).toBe('');
    });

    it('should handle undefined', () => {
      expect(escapeUrl(undefined)).toBe('');
    });

    it('should handle empty string', () => {
      expect(escapeUrl('')).toBe('');
    });

    it('should allow relative paths starting with /', () => {
      expect(escapeUrl('/api/events')).toBe('/api/events');
    });

    it('should allow relative paths starting with alphanumeric', () => {
      expect(escapeUrl('api/events')).toBe('api/events');
    });

    it('should block file: protocol', () => {
      expect(escapeUrl('file:///etc/passwd')).toBe('');
    });

    it('should block ftp: protocol', () => {
      expect(escapeUrl('ftp://example.com')).toBe('');
    });
  });

  describe('stripHtml', () => {
    it('should remove HTML tags', () => {
      expect(stripHtml('<p>Hello <strong>World</strong></p>')).toBe('Hello World');
    });

    it('should handle self-closing tags', () => {
      expect(stripHtml('Line 1<br/>Line 2')).toBe('Line 1Line 2');
    });

    it('should handle null', () => {
      expect(stripHtml(null)).toBe('');
    });

    it('should handle undefined', () => {
      expect(stripHtml(undefined)).toBe('');
    });

    it('should handle text without HTML', () => {
      expect(stripHtml('Plain text')).toBe('Plain text');
    });

    it('should strip script tags and content', () => {
      expect(stripHtml('<script>alert(1)</script>')).toBe('alert(1)');
    });
  });

  describe('sanitizeInput', () => {
    it('should trim whitespace', () => {
      expect(sanitizeInput('  hello  ')).toBe('hello');
    });

    it('should remove null bytes', () => {
      expect(sanitizeInput('hello\x00world')).toBe('helloworld');
    });

    it('should remove control characters', () => {
      expect(sanitizeInput('hello\x01\x02\x03world')).toBe('helloworld');
    });

    it('should preserve newlines', () => {
      expect(sanitizeInput('line1\nline2')).toBe('line1\nline2');
    });

    it('should preserve tabs', () => {
      expect(sanitizeInput('col1\tcol2')).toBe('col1\tcol2');
    });

    it('should handle null', () => {
      expect(sanitizeInput(null)).toBe('');
    });

    it('should handle undefined', () => {
      expect(sanitizeInput(undefined)).toBe('');
    });

    it('should remove DEL character (0x7F)', () => {
      expect(sanitizeInput('hello\x7Fworld')).toBe('helloworld');
    });
  });
});
