import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { participantService } from './participant.service.js';
import {
  createParticipantSchema,
  shareTokenSchema,
  tokenAndParticipantIdSchema,
  type CreateParticipantInput,
} from './participant.validators.js';
import { validate } from '../../infrastructure/http/middlewares/validate.middleware.js';
import { publicRateLimit, participantCreateRateLimit } from '../../infrastructure/http/middlewares/rate-limit.middleware.js';

// Public participant routes (no auth - accessed via share token)
export const participantRoutes = Router();

// Rate limiting for public routes
participantRoutes.use(publicRateLimit);

// POST /e/:token/participants - Create participant
participantRoutes.post(
  '/:token/participants',
  participantCreateRateLimit, // Stricter rate limit per event
  validate(shareTokenSchema, 'params'),
  validate(createParticipantSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const token = req.params.token as string;
      const result = await participantService.create(token, req.body as CreateParticipantInput);

      res.status(201).json({
        success: true,
        message: 'Participation enregistrée',
        participant: result,
      });
    } catch (error) {
      next(error);
    }
  }
);

// GET /e/:token/participants - List participants (public)
participantRoutes.get(
  '/:token/participants',
  validate(shareTokenSchema, 'params'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const token = req.params.token as string;
      const participants = await participantService.getByEventToken(token);

      res.json({
        success: true,
        data: participants,
      });
    } catch (error) {
      next(error);
    }
  }
);

// GET /e/:token/me - Participant propriétaire via son token secret (pré-remplissage)
participantRoutes.get(
  '/:token/me',
  validate(shareTokenSchema, 'params'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const token = req.params.token as string;
      const editToken = typeof req.query.p === 'string' ? req.query.p : '';
      const participant = await participantService.getByEditToken(token, editToken);

      res.json({
        success: true,
        participant: {
          name: participant.name,
          availabilities: participant.availabilities,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// GET /e/:token/participants/:id - Get single participant (public)
participantRoutes.get(
  '/:token/participants/:id',
  validate(tokenAndParticipantIdSchema, 'params'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const token = req.params.token as string;
      const participantId = req.params.id as string;
      const participant = await participantService.getByShareToken(token, participantId);

      // Don't expose email in public API
      res.json({
        success: true,
        participant: {
          ...participant,
          email: null,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);
