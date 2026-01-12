/**
 * XSS Protection - Escape utilities
 * EJS uses auto-escaping by default with <%= %>, but these functions
 * provide additional security for edge cases.
 */

/**
 * Escape a string for safe HTML display
 * Use this for user-generated content displayed in HTML
 */
export function escapeHtml(str: string | null | undefined): string {
  if (str === null || str === undefined) {
    return '';
  }
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Escape for use in HTML attributes
 * Same as escapeHtml but explicit for attribute context
 */
export function escapeAttr(str: string | null | undefined): string {
  return escapeHtml(str);
}

/**
 * Escape for use in JavaScript context
 * Returns a JSON-stringified version safe for inline JS
 */
export function escapeJs(str: string | null | undefined): string {
  if (str === null || str === undefined) {
    return 'null';
  }
  return JSON.stringify(str);
}

/**
 * Sanitize and validate a URL
 * Only allows http and https protocols
 */
export function escapeUrl(str: string | null | undefined): string {
  if (str === null || str === undefined || str === '') {
    return '';
  }

  try {
    const url = new URL(str);
    // Only allow http and https protocols
    if (!['http:', 'https:'].includes(url.protocol)) {
      return '';
    }
    return url.toString();
  } catch {
    // Reject URLs that could contain dangerous protocols
    const lowerStr = str.toLowerCase().trim();
    if (
      lowerStr.startsWith('javascript:') ||
      lowerStr.startsWith('data:') ||
      lowerStr.startsWith('vbscript:') ||
      lowerStr.startsWith('//')
    ) {
      return '';
    }
    // Only allow path-like relative URLs starting with / or alphanumeric
    if (/^[a-zA-Z0-9/]/.test(str)) {
      return encodeURI(str);
    }
    return '';
  }
}

/**
 * Strip all HTML tags from a string
 * Use for plain text extraction
 */
export function stripHtml(str: string | null | undefined): string {
  if (str === null || str === undefined) {
    return '';
  }
  return str.replace(/<[^>]*>/g, '');
}

/**
 * Sanitize input by trimming and removing control characters
 */
export function sanitizeInput(str: string | null | undefined): string {
  if (str === null || str === undefined) {
    return '';
  }
  // Remove control characters except newlines and tabs
  // eslint-disable-next-line no-control-regex
  return str.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '').trim();
}
