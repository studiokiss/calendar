import type { Request, Response, NextFunction } from 'express';
import { AppError } from '../../../shared/errors/index.js';
import { authService } from '../../../features/auth/auth.service.js';
import { verifyToken } from '../../crypto/index.js';
import { logger } from '../../logger/index.js';

export const SESSION_COOKIE = 'sid';

export const SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict' as const,
  signed: true,
};

export async function authenticate(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const sessionId = req.signedCookies[SESSION_COOKIE] as string | undefined;

  if (!sessionId) {
    // Redirect to login for admin pages
    if (req.path.startsWith('/admin')) {
      res.redirect('/admin/login');
      return;
    }
    next(AppError.unauthorized('Authentication required'));
    return;
  }

  const ip = req.ip ?? 'unknown';
  const userAgent = req.get('User-Agent') ?? '';

  const user = await authService.validateSession(sessionId, ip, userAgent);

  if (!user) {
    res.clearCookie(SESSION_COOKIE, SESSION_COOKIE_OPTIONS);
    if (req.path.startsWith('/admin')) {
      res.redirect('/admin/login');
      return;
    }
    next(AppError.unauthorized('Session expired or invalid'));
    return;
  }

  // Attach user to request (without sensitive data)
  const { passwordHash: _ph, apiKeyHash: _ak, ...safeUser } = user;
  req.user = safeUser;
  req.context.userId = user.id;
  req.context.sessionId = sessionId;

  next();
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    if (req.path.startsWith('/admin')) {
      res.redirect('/admin/login');
      return;
    }
    next(AppError.unauthorized('Authentication required'));
    return;
  }
  next();
}

export async function guestOnly(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const sessionId = req.signedCookies[SESSION_COOKIE] as string | undefined;

  if (sessionId) {
    const ip = req.ip ?? 'unknown';
    const userAgent = req.get('User-Agent') ?? '';
    const user = await authService.validateSession(sessionId, ip, userAgent);

    if (user) {
      // Valid session - redirect to dashboard
      res.redirect('/admin/dashboard');
      return;
    }
    // Invalid session - clear cookie and allow login
    res.clearCookie(SESSION_COOKIE, SESSION_COOKIE_OPTIONS);
  }

  next();
}

export async function authenticateApi(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith('Bearer ')) {
    next(AppError.unauthorized('Bearer token required'));
    return;
  }

  const token = authHeader.slice(7);

  // First try JWT token
  try {
    const payload = verifyToken(token);
    req.context.userId = payload.sub;
    next();
    return;
  } catch (error) {
    // Log JWT verification failure for debugging
    logger.debug({ error }, 'JWT verification failed, trying API key');
  }

  // Try API key
  const user = await authService.validateApiKey(token);
  if (user) {
    const { passwordHash: _ph, apiKeyHash: _ak, ...safeUser } = user;
    req.user = safeUser;
    req.context.userId = user.id;
    next();
    return;
  }

  logger.warn({ ip: req.ip }, 'API authentication failed: invalid JWT and API key');
  next(AppError.unauthorized('Invalid or expired token'));
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;

  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.slice(7);
    try {
      const payload = verifyToken(token);
      req.context.userId = payload.sub;
    } catch (error) {
      // Log for security monitoring, but don't block request
      logger.debug({ error }, 'Optional auth token validation failed');
    }
  }

  next();
}
