import type { Request, Response, NextFunction } from 'express';
import { timingSafeEqual } from 'crypto';
import { generateCsrfToken } from '../../crypto/index.js';
import { AppError } from '../../../shared/errors/index.js';

function timingSafeCompare(a: string, b: string): boolean {
  if (a.length !== b.length) {
    // Still compare to maintain constant time
    const dummy = Buffer.from(a);
    timingSafeEqual(dummy, dummy);
    return false;
  }
  return timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

const CSRF_COOKIE_NAME = '_csrf';
const CSRF_HEADER_NAME = 'x-csrf-token';
const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS'];

export function csrfProtection(req: Request, res: Response, next: NextFunction): void {
  // Generate CSRF token if not present
  let csrfToken = req.signedCookies[CSRF_COOKIE_NAME] as string | undefined;

  if (!csrfToken) {
    csrfToken = generateCsrfToken();
    res.cookie(CSRF_COOKIE_NAME, csrfToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      signed: true,
      maxAge: 24 * 60 * 60 * 1000, // 24 hours
    });
  }

  req.csrfToken = csrfToken;

  // Skip validation for safe methods
  if (SAFE_METHODS.includes(req.method)) {
    next();
    return;
  }

  // Validate CSRF token for state-changing requests
  const headerToken = req.headers[CSRF_HEADER_NAME] as string | undefined;
  const bodyToken = (req.body as Record<string, unknown>)._csrf as string | undefined;
  const submittedToken = headerToken ?? bodyToken;

  if (!submittedToken || !timingSafeCompare(submittedToken, csrfToken)) {
    next(AppError.forbidden('Invalid CSRF token'));
    return;
  }

  next();
}

export function getCsrfToken(req: Request): string {
  return req.csrfToken ?? '';
}

export function generateCsrfTokenMiddleware(req: Request, res: Response, next: NextFunction): void {
  let csrfToken = req.signedCookies[CSRF_COOKIE_NAME] as string | undefined;

  if (!csrfToken) {
    csrfToken = generateCsrfToken();
    res.cookie(CSRF_COOKIE_NAME, csrfToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      signed: true,
      maxAge: 24 * 60 * 60 * 1000, // 24 hours
    });
  }

  req.csrfToken = csrfToken;
  next();
}
