import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { eventRepository } from '../event/event.repository.js';
import { participantService } from '../participant/participant.service.js';
import { shareTokenSchema } from '../event/event.validators.js';
import { validate } from '../../infrastructure/http/middlewares/validate.middleware.js';
import { publicRateLimit, voteRateLimit } from '../../infrastructure/http/middlewares/rate-limit.middleware.js';
import { csrfProtection, generateCsrfTokenMiddleware } from '../../infrastructure/http/middlewares/csrf.middleware.js';
import { escapeHtml, parseDatesFromDb } from '../../shared/utils/index.js';
import { z } from 'zod';

export const publicRoutes = Router();

// Rate limiting for public routes
publicRoutes.use(publicRateLimit);

// Vote form schema
const voteSchema = z.object({
  name: z.string().min(2, 'Le nom doit contenir au moins 2 caractères').max(100).trim(),
  email: z.email('Email invalide').max(255).optional().or(z.literal('')).transform(v => v ?? undefined),
  availability: z.record(z.string(), z.array(z.string())).optional().default({}),
  _csrf: z.string().optional(),
});

// Helper to generate time slots
function generateTimeSlots(timeStart: string, timeEnd: string): string[] {
  const slots: string[] = [];
  const [startHour, startMin] = timeStart.split(':').map(Number);
  const [endHour, endMin] = timeEnd.split(':').map(Number);

  if (startHour === undefined || startMin === undefined ||
      endHour === undefined || endMin === undefined) {
    return slots;
  }

  let currentHour = startHour;
  let currentMin = startMin;

  while (
    currentHour < endHour ||
    (currentHour === endHour && currentMin < endMin)
  ) {
    slots.push(
      `${String(currentHour).padStart(2, '0')}:${String(currentMin).padStart(2, '0')}`
    );

    currentMin += 30;
    if (currentMin >= 60) {
      currentMin = 0;
      currentHour++;
    }
  }

  return slots;
}

// Helper to calculate heatmap
function calculateHeatmap(
  dates: string[],
  timeSlots: string[],
  participants: { availabilities: { date: string; timeSlot: string }[] }[]
): Record<string, Record<string, number>> {
  const matrix: Record<string, Record<string, number>> = {};

  for (const date of dates) {
    matrix[date] = {};
    for (const slot of timeSlots) {
      matrix[date][slot] = 0;
    }
  }

  for (const p of participants) {
    for (const a of p.availabilities) {
      const dateMatrix = matrix[a.date];
      if (dateMatrix) {
        const currentCount = dateMatrix[a.timeSlot];
        if (currentCount !== undefined) {
          dateMatrix[a.timeSlot] = currentCount + 1;
        }
      }
    }
  }

  return matrix;
}

// Helper for 404 response
function show404(res: Response): void {
  res.status(404)
    .set('Content-Type', 'text/html; charset=iso-8859-1')
    .send(`<!DOCTYPE HTML PUBLIC "-//IETF//DTD HTML 2.0//EN">
<html><head>
<title>404 Not Found</title>
</head><body>
<h1>Not Found</h1>
<p>The requested URL was not found on this server.</p>
</body></html>
`);
}

// GET /e/:token - Show vote form
publicRoutes.get(
  '/:token',
  validate(shareTokenSchema, 'params'),
  generateCsrfTokenMiddleware,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const token = req.params.token as string;

      const event = await eventRepository.findByShareTokenWithParticipants(token);

      if (!event) {
        show404(res); return;
      }

      const dates = parseDatesFromDb(event.dates);
      const timeSlots = generateTimeSlots(event.timeStart, event.timeEnd);
      const availabilityMatrix = calculateHeatmap(dates, timeSlots, event.participants);

      res.render('public/vote', {
        event: {
          title: event.title,
          description: event.description,
          dates,
          timeSlots,
        },
        token,
        availabilityMatrix,
        participants: event.participants.map(p => ({
          name: p.name,
        })),
        totalParticipants: event.participants.length,
        csrfToken: req.csrfToken,
        success: req.query.success === 'true',
        error: null,
        formData: null,
        escapeHtml,
      });
    } catch (error) {
      next(error);
    }
  }
);

// POST /e/:token - Submit vote
publicRoutes.post(
  '/:token',
  validate(shareTokenSchema, 'params'),
  voteRateLimit,
  csrfProtection,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const token = req.params.token as string;

      const event = await eventRepository.findByShareTokenWithParticipants(token);

      if (!event) {
        show404(res); return;
      }

      // Parse availability from form data
      // Form sends: availability[2026-01-15][]=09:00&availability[2026-01-15][]=09:30
      const body = req.body as Record<string, unknown>;
      const rawAvailability = (body.availability ?? {}) as Record<string, unknown>;
      const availability: Record<string, string[]> = {};

      for (const [date, slots] of Object.entries(rawAvailability)) {
        if (Array.isArray(slots)) {
          availability[date] = slots.filter((s): s is string => typeof s === 'string');
        } else if (typeof slots === 'string') {
          availability[date] = [slots];
        }
      }

      // Validate input
      const result = voteSchema.safeParse({
        name: body.name,
        email: body.email,
        availability,
      });

      if (!result.success) {
        const dates = parseDatesFromDb(event.dates);
        const timeSlots = generateTimeSlots(event.timeStart, event.timeEnd);
        const availabilityMatrix = calculateHeatmap(dates, timeSlots, event.participants);

        res.render('public/vote', {
          event: {
            title: event.title,
            description: event.description,
            dates,
            timeSlots,
          },
          token,
          availabilityMatrix,
          participants: event.participants.map(p => ({ name: p.name })),
          totalParticipants: event.participants.length,
          csrfToken: req.csrfToken,
          success: false,
          error: result.error.issues[0]?.message ?? 'Veuillez remplir tous les champs requis',
          formData: body,
          escapeHtml,
        });
        return;
      }

      const { name, email } = result.data;

      // Check if participant with same name exists
      const existingParticipant = event.participants.find(
        p => p.name.toLowerCase() === name.toLowerCase()
      );

      let participantId: string;
      if (existingParticipant) {
        // Update existing participant
        const updated = await participantService.update(token, existingParticipant.id, {
          email,
          availabilities: availability,
        });
        participantId = updated.id;
      } else {
        // Create new participant
        const created = await participantService.create(token, {
          name,
          email,
          availabilities: availability,
        });
        participantId = created.id;
      }

      // pid permet au client de mémoriser le participant (localStorage) pour la ré-édition
      res.redirect(`/e/${token}?success=true&pid=${participantId}`);
    } catch (error) {
      next(error);
    }
  }
);
