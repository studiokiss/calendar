import { z } from 'zod';

/**
 * Safe JSON parsing utilities
 * Protects against:
 * - Malformed JSON
 * - Invalid data structures
 * - Prototype pollution
 * - Excessive depth/size attacks
 */

// Schema for date arrays (YYYY-MM-DD format, max 31 items)
const datesArraySchema = z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).max(31);

/**
 * Safely parse dates JSON from database with validation
 * @param datesJson - JSON string containing array of date strings
 * @returns Validated array of date strings, empty array on failure
 */
export function parseDatesFromDb(datesJson: string): string[] {
  try {
    // Limit input size to prevent DoS
    if (datesJson.length > 2048) {
      return [];
    }

    const parsed: unknown = JSON.parse(datesJson);
    const result = datesArraySchema.safeParse(parsed);

    if (result.success) {
      return result.data;
    }

    return [];
  } catch {
    return [];
  }
}

/**
 * Safely parse JSON with size limit
 * @param jsonStr - JSON string to parse
 * @param maxSize - Maximum allowed size in bytes (default 10KB)
 * @returns Parsed object or null on failure
 */
export function safeJsonParse(jsonStr: string, maxSize = 10240): unknown {
  try {
    if (jsonStr.length > maxSize) {
      return null;
    }
    return JSON.parse(jsonStr) as unknown;
  } catch {
    return null;
  }
}
