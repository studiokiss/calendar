import type { Request, Response, NextFunction } from 'express';
import { z, ZodError } from 'zod';
import { AppError } from '../../../shared/errors/index.js';

type ValidationTarget = 'body' | 'params' | 'query';

export function validate<T>(
  schema: z.ZodType<T>,
  target: ValidationTarget = 'body'
) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      const data: unknown = req[target];
      const validated = schema.parse(data);

      // Replace request data with validated/transformed data
      if (target === 'body') {
        req.body = validated;
      } else if (target === 'params') {
        req.params = validated as typeof req.params;
      } else {
        req.query = validated as typeof req.query;
      }

      next();
    } catch (error) {
      if (error instanceof ZodError) {
        // In production, hide detailed validation paths to prevent information disclosure
        const isProduction = process.env.NODE_ENV === 'production';
        const messages = isProduction
          ? 'Invalid input provided'
          : error.issues.map((e) => `${e.path.join('.')}: ${e.message}`).join(', ');
        next(AppError.badRequest(messages, 'VALIDATION_ERROR'));
        return;
      }
      next(error);
    }
  };
}
