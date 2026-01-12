import type { Request, Response, NextFunction } from 'express';
import { AppError } from '../../../shared/errors/index.js';
import { logger } from '../../logger/index.js';

export function errorHandler(
  error: Error,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  const requestId = req.context.requestId;

  if (error instanceof AppError) {
    // Operational errors - expected and handled
    logger.warn(
      {
        requestId,
        statusCode: error.statusCode,
        code: error.code,
        path: req.path,
        method: req.method,
      },
      error.message
    );

    // Return JSON for API routes
    if (req.path.startsWith('/api/')) {
      res.status(error.statusCode).json({
        success: false,
        error: {
          message: error.message,
          code: error.code,
        },
      });
      return;
    }

    // Return HTML for other routes
    res.status(error.statusCode).render('errors/500', {
      message: error.message,
      statusCode: error.statusCode,
    });
    return;
  }

  // Unexpected errors - log full stack
  logger.error(
    {
      requestId,
      path: req.path,
      method: req.method,
      stack: error.stack,
    },
    `Unexpected error: ${error.message}`
  );

  // Return generic error to client
  if (req.path.startsWith('/api/')) {
    res.status(500).json({
      success: false,
      error: {
        message: 'Internal server error',
        code: 'INTERNAL_ERROR',
      },
    });
    return;
  }

  res.status(500).render('errors/500', {
    message: 'Internal server error',
    statusCode: 500,
  });
}
