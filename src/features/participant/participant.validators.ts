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

// Time slot format: HH:MM
const timeSlotRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

// Date format: YYYY-MM-DD
const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

// Availabilities: Record<date, timeSlots[]>
// Example: { "2026-01-15": ["09:00", "09:30", "10:00"] }
export const availabilitiesSchema = z
  .record(
    z.string().regex(dateRegex, 'Date invalide (format YYYY-MM-DD)'),
    z
      .array(z.string().regex(timeSlotRegex, 'Créneau horaire invalide (format HH:MM)'))
      .max(48, 'Maximum 48 créneaux par jour')
  )
  .refine(
    (obj) => Object.keys(obj).length <= 31,
    'Maximum 31 dates différentes'
  );

export const createParticipantSchema = z.object({
  name: z
    .string()
    .min(1, 'Le nom est requis')
    .max(100, 'Le nom ne doit pas dépasser 100 caractères')
    .transform(sanitizeString),
  email: z
    .email('Email invalide')
    .max(254)
    .transform(sanitizeString)
    .optional()
    .or(z.literal('')),
  availabilities: availabilitiesSchema,
  _csrf: z.string().optional(),
});

export const updateParticipantSchema = z.object({
  name: z
    .string()
    .min(1, 'Le nom est requis')
    .max(100, 'Le nom ne doit pas dépasser 100 caractères')
    .transform(sanitizeString)
    .optional(),
  email: z
    .email('Email invalide')
    .max(254)
    .transform(sanitizeString)
    .optional()
    .or(z.literal('')),
  availabilities: availabilitiesSchema.optional(),
  _csrf: z.string().optional(),
});

export const participantIdSchema = z.object({
  id: z.string().min(1, 'ID requis'),
});

export const shareTokenSchema = z.object({
  token: z
    .string()
    .length(16, 'Token invalide')
    .regex(/^[a-zA-Z0-9_-]+$/, 'Token invalide'),
});

// Params combinés : le middleware validate remplace req.params par le résultat
// parsé (zod strippe les clés inconnues), donc chaîner deux validateurs 'params'
// perdrait le premier. On valide token + id en une seule passe.
export const tokenAndParticipantIdSchema = shareTokenSchema.extend({
  id: z.string().min(1, 'ID requis'),
});

// Édition inline côté admin : /admin/events/:id/participants/:pid
const idHex32 = z.string().length(32).regex(/^[a-f0-9]+$/, 'ID invalide');

export const adminParticipantParamsSchema = z.object({
  id: idHex32,
  pid: idHex32,
});

export const adminUpdateAvailabilitiesSchema = z.object({
  availabilities: availabilitiesSchema,
  _csrf: z.string().optional(),
});

export type CreateParticipantInput = z.infer<typeof createParticipantSchema>;
export type UpdateParticipantInput = z.infer<typeof updateParticipantSchema>;
export type Availabilities = z.infer<typeof availabilitiesSchema>;
