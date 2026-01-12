import { Router, Request, Response } from 'express';
import { getDb } from '../../infrastructure/database/index.js';
import { users } from '../../infrastructure/database/schema.js';

const router = Router();

interface HealthResponse {
  status: 'healthy' | 'unhealthy';
  timestamp: string;
  uptime: number;
  version: string;
  database?: 'connected' | 'disconnected';
  error?: string;
}

/**
 * Check database connectivity
 */
function checkDatabase(): boolean {
  try {
    const db = getDb();
    // Simple query to check database is accessible
    db.select({ id: users.id }).from(users).limit(1).all();
    return true;
  } catch {
    return false;
  }
}

/**
 * GET /health
 * Full health check with database verification and system metrics
 */
router.get('/health', (_req: Request, res: Response) => {
  const response: HealthResponse = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    version: process.env.npm_package_version ?? '2.0.0',
  };

  if (checkDatabase()) {
    response.database = 'connected';
    res.json(response);
  } else {
    response.status = 'unhealthy';
    response.database = 'disconnected';
    response.error = 'Database connection failed';
    res.status(503).json(response);
  }
});

/**
 * GET /ready
 * Readiness probe for Kubernetes/Docker
 * Returns 200 if app can serve traffic
 */
router.get('/ready', (_req: Request, res: Response) => {
  if (checkDatabase()) {
    res.status(200).send('OK');
  } else {
    res.status(503).send('NOT READY');
  }
});

/**
 * GET /live
 * Liveness probe for Kubernetes/Docker
 * Returns 200 if process is alive
 */
router.get('/live', (_req: Request, res: Response) => {
  res.status(200).send('OK');
});

export { router as healthRoutes };
