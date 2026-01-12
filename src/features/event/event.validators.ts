import { z } from 'zod';

// Sanitization transformer
const sanitizeString = (str: string) => {
  let result = '';
  for (const ch of str.trim()) {
    const code = ch.codePointAt(0) ?? 0;
    // Skip control characters except tab (\t=9), newline (\n=10), carriage return (\r=13)
    if ((code <= 8) || code === 11 || code === 12 || (code >= 14 && code <= 31) || code === 127) {
      continue;
    }
    result += ch;
  }
  return result;
};

// Time format HH:MM
const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

// Date format YYYY-MM-DD
const dateRegex = /^\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])$/;

// Helper to check if a string looks like a decimal IP (e.g., 2130706433 = 127.0.0.1)
const isDecimalIp = (hostname: string): boolean => {
  // Decimal IPs are pure numbers that can be converted to IPv4
  if (!/^\d+$/.test(hostname)) return false;
  const num = parseInt(hostname, 10);
  // Valid IPv4 range: 0 to 4294967295 (2^32 - 1)
  return num >= 0 && num <= 4294967295;
};

// Helper to check if hostname is in 127.0.0.0/8 range (loopback)
const isLoopbackIp = (hostname: string): boolean => {
  // Match 127.x.x.x
  if (/^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(hostname)) {
    return true;
  }
  // Check decimal representation of 127.0.0.0/8 (2130706432 to 2147483647)
  if (/^\d+$/.test(hostname)) {
    const num = parseInt(hostname, 10);
    return num >= 2130706432 && num <= 2147483647;
  }
  return false;
};

// Helper to validate webhook URL against SSRF
export const isValidWebhookUrl = (url: string | undefined | null): boolean => {
  if (!url) return true;
  try {
    const parsed = new URL(url);
    const hostname = parsed.hostname.toLowerCase();

    // Block decimal IP addresses (bypass attempt)
    if (isDecimalIp(hostname)) {
      return false;
    }

    // Block localhost and loopback (entire 127.0.0.0/8 range)
    if (
      hostname === 'localhost' ||
      isLoopbackIp(hostname)
    ) {
      return false;
    }

    // Block private IPv4 addresses (SSRF protection)
    if (
      hostname.startsWith('10.') ||
      hostname.startsWith('192.168.') ||
      hostname.startsWith('172.16.') ||
      hostname.startsWith('172.17.') ||
      hostname.startsWith('172.18.') ||
      hostname.startsWith('172.19.') ||
      hostname.startsWith('172.2') ||
      hostname.startsWith('172.30.') ||
      hostname.startsWith('172.31.') ||
      hostname.endsWith('.local') ||
      hostname.endsWith('.internal') ||
      hostname === '0.0.0.0' ||
      hostname.startsWith('169.254.')
    ) {
      return false;
    }

    // Block IPv6 loopback and private addresses
    if (
      hostname === '::1' ||
      hostname === '[::1]' ||
      hostname.startsWith('fe80:') ||    // Link-local
      hostname.startsWith('[fe80:') ||
      hostname.startsWith('fc') ||        // Unique local (fc00::/7)
      hostname.startsWith('[fc') ||
      hostname.startsWith('fd') ||        // Unique local (fd00::/8)
      hostname.startsWith('[fd') ||
      hostname === '::' ||                // Unspecified address
      hostname === '[::]' ||
      hostname.startsWith('[::ffff:') ||  // IPv6-mapped IPv4 (bypass vector)
      hostname.startsWith('[0:0:0:0:0:ffff:')
    ) {
      return false;
    }

    return true;
  } catch {
    return false;
  }
};

const webhookUrlSchema = z
  .url('URL invalide')
  .max(500)
  .refine((url) => !url || url.startsWith('https://'), { message: 'HTTPS requis' })
  .refine(isValidWebhookUrl, { message: 'URL non autorisee (adresse privee)' })
  .optional()
  .nullable()
  .or(z.literal(''));

const discordWebhookUrlSchema = z
  .url('URL Discord invalide')
  .max(500)
  .refine((url) => !url || url.startsWith('https://discord.com/api/webhooks/'), {
    message: 'URL Discord webhook invalide',
  })
  .optional()
  .nullable()
  .or(z.literal(''));

// Transform JSON string to array for form submissions
// Security: limit size to prevent DoS attacks with large payloads
const MAX_DATES_JSON_SIZE = 2048; // ~31 dates with YYYY-MM-DD format + overhead

const datesPreprocess = (val: unknown) => {
  if (typeof val === 'string') {
    // Size limit to prevent DoS
    if (val.length > MAX_DATES_JSON_SIZE) {
      return val; // Let Zod validation fail with proper error
    }
    try {
      const parsed: unknown = JSON.parse(val);
      return Array.isArray(parsed) ? parsed : val;
    } catch {
      return val;
    }
  }
  return val;
};

export const createEventSchema = z.object({
  title: z
    .string()
    .min(1, 'Le titre est requis')
    .max(200, 'Le titre ne doit pas depasser 200 caracteres')
    .transform(sanitizeString),
  description: z
    .string()
    .max(2000, 'La description ne doit pas depasser 2000 caracteres')
    .transform(sanitizeString)
    .optional()
    .nullable(),
  dates: z.preprocess(
    datesPreprocess,
    z
      .array(z.string().regex(dateRegex, 'Format de date invalide (YYYY-MM-DD)'))
      .min(1, 'Au moins une date est requise')
      .max(31, 'Maximum 31 dates')
  ),
  timeStart: z
    .string()
    .regex(timeRegex, 'Format horaire invalide (HH:MM)'),
  timeEnd: z
    .string()
    .regex(timeRegex, 'Format horaire invalide (HH:MM)'),
  webhookUrl: webhookUrlSchema,
  discordWebhookUrl: discordWebhookUrlSchema,
  _csrf: z.string().optional(),
});

export const updateEventSchema = z.object({
  title: z
    .string()
    .min(1)
    .max(200)
    .transform(sanitizeString)
    .optional(),
  description: z
    .string()
    .max(2000)
    .transform(sanitizeString)
    .optional()
    .nullable(),
  webhookUrl: webhookUrlSchema,
  discordWebhookUrl: discordWebhookUrlSchema,
  _csrf: z.string().optional(),
});

export const eventIdSchema = z.object({
  id: z.string().length(32).regex(/^[a-f0-9]+$/, 'ID invalide'),
});

export const shareTokenSchema = z.object({
  token: z
    .string()
    .length(16)
    .regex(/^[a-zA-Z0-9_-]+$/, 'Token invalide'),
});

// API-specific schemas (without CSRF)
export const createEventApiSchema = createEventSchema.omit({ _csrf: true });
export const updateEventApiSchema = updateEventSchema.omit({ _csrf: true });

// Pagination schema
export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type CreateEventApiInput = z.infer<typeof createEventApiSchema>;
export type UpdateEventApiInput = z.infer<typeof updateEventApiSchema>;
export type PaginationInput = z.infer<typeof paginationSchema>;
