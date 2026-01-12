import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { eventService } from './event.service.js';
import {
  createEventApiSchema,
  updateEventApiSchema,
  eventIdSchema,
  shareTokenSchema,
  paginationSchema,
  type CreateEventApiInput,
  type UpdateEventApiInput,
} from './event.validators.js';
import { validate } from '../../infrastructure/http/middlewares/validate.middleware.js';
import { authenticateApi } from '../../infrastructure/http/middlewares/auth.middleware.js';
import { apiRateLimit } from '../../infrastructure/http/middlewares/rate-limit.middleware.js';
import { AppError } from '../../shared/errors/index.js';

// API routes (authenticated)
export const eventRoutes = Router();

// Apply API auth and rate limiting to all routes
eventRoutes.use(authenticateApi);
eventRoutes.use(apiRateLimit);

// GET /api/v1/events - List events
eventRoutes.get('/', validate(paginationSchema, 'query'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.context.userId;
    if (!userId) {
      throw AppError.unauthorized('User ID not found in context');
    }

    // After validation, query contains validated values
    const pagination = {
      page: Number(req.query.page) || 1,
      limit: Number(req.query.limit) || 20,
    };
    const result = await eventService.listEvents(userId, pagination);

    res.json(result);
  } catch (error) {
    next(error);
  }
});

// POST /api/v1/events - Create event
eventRoutes.post('/', validate(createEventApiSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.context.userId;
    if (!userId) {
      throw AppError.unauthorized('User ID not found in context');
    }

    const result = await eventService.createEvent(userId, req.body as CreateEventApiInput);

    res.status(201).json({
      ...result,
      message: 'Event created successfully',
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/v1/events/:id - Get event details
eventRoutes.get('/:id', validate(eventIdSchema, 'params'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.context.userId;
    if (!userId) {
      throw AppError.unauthorized('User ID not found in context');
    }

    const eventId = req.params.id as string;
    const event = await eventService.getEvent(eventId, userId);

    if (!event) {
      throw AppError.notFound('Event not found');
    }

    res.json(event);
  } catch (error) {
    next(error);
  }
});

// PUT /api/v1/events/:id - Update event
eventRoutes.put(
  '/:id',
  validate(eventIdSchema, 'params'),
  validate(updateEventApiSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.context.userId;
      if (!userId) {
        throw AppError.unauthorized('User ID not found in context');
      }

      const eventId = req.params.id as string;
      const _result = await eventService.updateEvent(eventId, userId, req.body as UpdateEventApiInput);

      res.json({
        message: 'Event updated successfully',
        // Note: webhookSecret is never returned for security reasons
        // It's only available at event creation time
      });
    } catch (error) {
      next(error);
    }
  }
);

// DELETE /api/v1/events/:id - Delete event
eventRoutes.delete('/:id', validate(eventIdSchema, 'params'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.context.userId;
    if (!userId) {
      throw AppError.unauthorized('User ID not found in context');
    }

    const eventId = req.params.id as string;
    await eventService.deleteEvent(eventId, userId);

    res.json({ message: 'Event deleted successfully' });
  } catch (error) {
    next(error);
  }
});

// GET /api/v1/events/:id/participants - Get event participants
eventRoutes.get(
  '/:id/participants',
  validate(eventIdSchema, 'params'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.context.userId;
      if (!userId) {
        throw AppError.unauthorized('User ID not found in context');
      }

      const eventId = req.params.id as string;
      const participants = await eventService.getParticipants(eventId, userId);

      res.json({ data: participants });
    } catch (error) {
      next(error);
    }
  }
);

// Public routes (no auth required)
export const publicEventRoutes = Router();

// GET /e/:token - Public event page
publicEventRoutes.get('/:token', validate(shareTokenSchema, 'params'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const token = req.params.token as string;
    const event = await eventService.getEventByShareToken(token);

    if (!event) {
      throw AppError.notFound('Event not found');
    }

    // For now, return JSON. In future, render EJS template
    res.json(event);
  } catch (error) {
    next(error);
  }
});
