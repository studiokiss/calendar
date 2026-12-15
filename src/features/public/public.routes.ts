import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { eventRepository } from '../event/event.repository.js';
import { participantService } from '../participant/participant.service.js';
import { shareTokenSchema } from '../event/event.validators.js';
import { validate } from '../../infrastructure/http/middlewares/validate.middleware.js';
import { publicRateLimit, voteRateLimit } from '../../infrastructure/http/middlewares/rate-limit.middleware.js';
import { csrfProtection, generateCsrfTokenMiddleware } from '../../infrastructure/http/middlewares/csrf.middleware.js';
import { parseDatesFromDb, generateTimeSlots } from '../../shared/utils/index.js';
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

// Rendu de la page de vote. Centralisé car appelé au GET, aux erreurs de
// validation et aux refus d'écriture (nom déjà pris, lien de modif invalide).
interface VoteEvent {
  title: string;
  description: string | null;
  dates: string;
  timeStart: string;
  timeEnd: string;
  participants: { availabilities: { date: string; timeSlot: string }[]; name: string }[];
}

function renderVote(
  req: Request,
  res: Response,
  event: VoteEvent,
  opts: { token: string; error?: string | null; success?: boolean; formData?: unknown }
): void {
  const dates = parseDatesFromDb(event.dates);
  const timeSlots = generateTimeSlots(event.timeStart, event.timeEnd);
  const availabilityMatrix = calculateHeatmap(dates, timeSlots, event.participants);

  res.render('public/vote', {
    event: { title: event.title, description: event.description, dates, timeSlots },
    token: opts.token,
    availabilityMatrix,
    participants: event.participants.map((p) => ({ name: p.name })),
    totalParticipants: event.participants.length,
    csrfToken: req.csrfToken,
    success: opts.success ?? false,
    error: opts.error ?? null,
    formData: opts.formData ?? null,
  });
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

      renderVote(req, res, event, {
        token,
        success: req.query.success === 'true',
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
        renderVote(req, res, event, {
          token,
          error: result.error.issues[0]?.message ?? 'Veuillez remplir tous les champs requis',
          formData: body,
        });
        return;
      }

      const { name, email } = result.data;
      const editToken = typeof body.editToken === 'string' && body.editToken ? body.editToken : undefined;

      // Le secret editToken, remis au participant lors de sa première réponse,
      // est la seule preuve d'identité : sans lui, impossible de modifier la
      // réponse d'autrui, même en connaissant le lien de l'événement.
      let ownerToken: string | undefined;
      if (editToken) {
        try {
          const updated = await participantService.update(token, editToken, {
            name,
            email,
            availabilities: availability,
          });
          ownerToken = updated.editToken;
        } catch {
          renderVote(req, res, event, {
            token,
            error: "Lien de modification invalide. Rouvre le lien obtenu lors de l'enregistrement de ta réponse.",
            formData: body,
          });
          return;
        }
      } else {
        const nameTaken = event.participants.some(
          (p) => p.name.toLowerCase() === name.toLowerCase()
        );
        if (nameTaken) {
          renderVote(req, res, event, {
            token,
            error: 'Ce nom a déjà répondu. Pour modifier cette réponse, rouvre le lien de modification obtenu lors de son enregistrement.',
            formData: body,
          });
          return;
        }
        const created = await participantService.create(token, { name, email, availabilities: availability });
        ownerToken = created.editToken;
      }

      // p = editToken : le client le mémorise (localStorage) pour la ré-édition
      res.redirect(`/e/${token}?success=true&p=${ownerToken ?? ''}`);
    } catch (error) {
      next(error);
    }
  }
);
