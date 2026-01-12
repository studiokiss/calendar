import type { Request, Response, NextFunction } from 'express';
import { randomUUID } from 'crypto';

export function securityMiddleware(req: Request, res: Response, next: NextFunction): void {
  // Generate request ID for tracing
  const requestId = randomUUID();
  req.context = {
    requestId,
  };

  // Add request ID to response headers
  res.setHeader('X-Request-ID', requestId);

  // Remove server signature
  res.removeHeader('X-Powered-By');

  next();
}
