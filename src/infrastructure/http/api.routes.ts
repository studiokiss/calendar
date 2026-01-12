import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { eventRoutes } from '../../features/event/event.routes.js';
import { eventService } from '../../features/event/event.service.js';
import { isValidWebhookUrl } from '../../features/event/event.validators.js';
import { authenticateApi } from './middlewares/auth.middleware.js';
import { apiRateLimit } from './middlewares/rate-limit.middleware.js';
import { AppError } from '../../shared/errors/index.js';
import { z } from 'zod';

const apiRouter = Router();

// Event routes
apiRouter.use('/events', eventRoutes);

// Stats route
apiRouter.get('/stats', authenticateApi, apiRateLimit, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.context.userId;
    if (!userId) {
      throw AppError.unauthorized('User ID not found in context');
    }

    const stats = await eventService.getStats(userId);
    res.json(stats);
  } catch (error) {
    next(error);
  }
});

// Webhook test route
const webhookTestSchema = z.object({
  url: z.url('Invalid URL'),
  secret: z.string().optional(),
});

apiRouter.post('/webhooks/test', authenticateApi, apiRateLimit, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const validation = webhookTestSchema.safeParse(req.body);
    if (!validation.success) {
      throw AppError.badRequest(validation.error.issues.map(e => e.message).join(', '));
    }

    const { url, secret } = validation.data;

    // SSRF protection - block private/localhost URLs
    if (!isValidWebhookUrl(url)) {
      throw AppError.badRequest('URL non autorisee (adresse privee)');
    }

    // Simple webhook test - just check if URL is reachable
    const startTime = Date.now();
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => { controller.abort(); }, 5000);

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(secret && { 'X-Webhook-Secret': secret }),
        },
        body: JSON.stringify({
          type: 'test',
          timestamp: new Date().toISOString(),
        }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      res.json({
        success: response.ok,
        statusCode: response.status,
        responseTime: Date.now() - startTime,
      });
    } catch (error) {
      res.json({
        success: false,
        statusCode: null,
        responseTime: Date.now() - startTime,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  } catch (error) {
    next(error);
  }
});

export { apiRouter };
