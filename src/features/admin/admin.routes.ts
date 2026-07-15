import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { adminService } from './admin.service.js';
import { eventService } from '../event/event.service.js';
import { participantService } from '../participant/participant.service.js';
import { authenticate } from '../../infrastructure/http/middlewares/auth.middleware.js';
import { csrfProtection, generateCsrfTokenMiddleware } from '../../infrastructure/http/middlewares/csrf.middleware.js';
import { validate } from '../../infrastructure/http/middlewares/validate.middleware.js';
import { createEventSchema, updateEventSchema, eventIdSchema, type CreateEventApiInput, type UpdateEventApiInput } from '../event/event.validators.js';
import { adminParticipantParamsSchema, adminUpdateAvailabilitiesSchema } from '../participant/participant.validators.js';
import { AppError } from '../../shared/errors/index.js';
import { escapeHtml } from '../../shared/utils/escape.js';

export const adminRoutes = Router();

// All admin routes require authentication
adminRoutes.use(authenticate);

// === DASHBOARD ===

// GET /admin/dashboard - Dashboard home
adminRoutes.get('/dashboard', generateCsrfTokenMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      throw AppError.unauthorized('User not found');
    }

    const stats = await adminService.getDashboardStats(userId);

    res.render('admin/dashboard', {
      user: req.user,
      stats,
      csrfToken: req.csrfToken,
      escapeHtml,
    });
  } catch (error) {
    next(error);
  }
});

// === EVENTS LIST ===

// GET /admin/events - List all events
adminRoutes.get('/events', generateCsrfTokenMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      throw AppError.unauthorized('User not found');
    }

    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const deleted = req.query.deleted === 'true';
    const result = await adminService.getEventList(userId, page, 10);

    res.render('admin/events', {
      user: req.user,
      events: result.events,
      page: result.page,
      totalPages: result.totalPages,
      totalEvents: result.total,
      deleted,
      csrfToken: req.csrfToken,
      escapeHtml,
    });
  } catch (error) {
    next(error);
  }
});

// === EVENT CREATION ===

// GET /admin/events/create - Show create form
adminRoutes.get('/events/create', generateCsrfTokenMiddleware, (req: Request, res: Response) => {
  res.render('admin/event-create', {
    user: req.user,
    csrfToken: req.csrfToken,
    error: null,
    formData: null,
  });
});

// POST /admin/events - Create event
adminRoutes.post(
  '/events',
  csrfProtection,
  validate(createEventSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        throw AppError.unauthorized('User not found');
      }

      const body = req.body as CreateEventApiInput;
      const result = await eventService.createEvent(userId, body);

      res.redirect(`/admin/events/${result.id}?created=true`);
    } catch (error) {
      // Re-render form with error
      if (error instanceof AppError) {
        res.render('admin/event-create', {
          user: req.user,
          csrfToken: req.csrfToken,
          error: error.message,
          formData: req.body as Record<string, unknown>,
        });
        return;
      }
      next(error);
    }
  }
);

// === EVENT DETAIL ===

// GET /admin/events/:id - Show event detail
adminRoutes.get(
  '/events/:id',
  validate(eventIdSchema, 'params'),
  generateCsrfTokenMiddleware,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        throw AppError.unauthorized('User not found');
      }

      const eventId = req.params.id as string;
      const event = await adminService.getEventDetail(eventId, userId);

      if (!event) {
        res.status(404).render('errors/404');
        return;
      }

      const created = req.query.created === 'true';

      const baseUrl = `${req.protocol}://${req.get('host') ?? ''}`;

      res.render('admin/event-detail', {
        user: req.user,
        event,
        created,
        csrfToken: req.csrfToken,
        escapeHtml,
        baseUrl,
      });
    } catch (error) {
      next(error);
    }
  }
);

// === EVENT UPDATE ===

// GET /admin/events/:id/edit - Show edit form
adminRoutes.get(
  '/events/:id/edit',
  validate(eventIdSchema, 'params'),
  generateCsrfTokenMiddleware,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        throw AppError.unauthorized('User not found');
      }

      const eventId = req.params.id as string;
      const event = await adminService.getEventDetail(eventId, userId);

      if (!event) {
        res.status(404).render('errors/404');
        return;
      }

      res.render('admin/event-edit', {
        user: req.user,
        event,
        csrfToken: req.csrfToken,
        error: null,
        escapeHtml,
      });
    } catch (error) {
      next(error);
    }
  }
);

// POST /admin/events/:id - Update event
adminRoutes.post(
  '/events/:id',
  validate(eventIdSchema, 'params'),
  csrfProtection,
  validate(updateEventSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        throw AppError.unauthorized('User not found');
      }

      const eventId = req.params.id as string;
      await eventService.updateEvent(eventId, userId, req.body as UpdateEventApiInput);

      res.redirect(`/admin/events/${eventId}?updated=true`);
    } catch (error) {
      next(error);
    }
  }
);

// === PARTICIPANT INLINE EDIT ===

// POST /admin/events/:id/participants/:pid - Update a participant's availabilities
adminRoutes.post(
  '/events/:id/participants/:pid',
  validate(adminParticipantParamsSchema, 'params'),
  csrfProtection,
  validate(adminUpdateAvailabilitiesSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        throw AppError.unauthorized('User not found');
      }

      const eventId = req.params.id as string;
      const participantId = req.params.pid as string;
      const { availabilities } = req.body as { availabilities: Record<string, string[]> };

      const updated = await participantService.updateAvailabilitiesByAdmin(
        eventId,
        participantId,
        userId,
        availabilities
      );

      res.json({ success: true, participant: updated });
    } catch (error) {
      next(error);
    }
  }
);

// === EVENT DELETE ===

// POST /admin/events/:id/delete - Delete event
adminRoutes.post(
  '/events/:id/delete',
  validate(eventIdSchema, 'params'),
  csrfProtection,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        throw AppError.unauthorized('User not found');
      }

      const eventId = req.params.id as string;
      await eventService.deleteEvent(eventId, userId);

      res.redirect('/admin/events?deleted=true');
    } catch (error) {
      next(error);
    }
  }
);
