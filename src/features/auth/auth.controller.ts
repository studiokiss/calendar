import type { Request, Response } from 'express';
import { authService } from './auth.service.js';
import { loginSchema } from './auth.validators.js';
import { logger } from '../../infrastructure/logger/index.js';
import { config } from '../../infrastructure/config/index.js';
import { SESSION_COOKIE, SESSION_COOKIE_OPTIONS } from '../../infrastructure/http/middlewares/auth.middleware.js';
const securityLogger = logger.child({ component: 'auth' });

export class AuthController {
  showLoginForm(req: Request, res: Response): void {
    res.render('admin/login', {
      error: null,
      csrfToken: req.csrfToken,
    });
  }

  async login(req: Request, res: Response): Promise<void> {
    try {
      // Validate input
      const result = loginSchema.safeParse(req.body);

      if (!result.success) {
        res.render('admin/login', {
          error: 'Identifiants requis',
          csrfToken: req.csrfToken,
        });
        return;
      }

      const { username, password } = result.data;
      const ip = req.ip ?? 'unknown';
      const userAgent = req.get('User-Agent') ?? '';

      // Attempt login
      const loginResult = await authService.login(username, password, ip, userAgent);

      if (!loginResult.success) {
        res.render('admin/login', {
          error: loginResult.error,
          csrfToken: req.csrfToken,
        });
        return;
      }

      // Set session cookie
      res.cookie(SESSION_COOKIE, loginResult.sessionId, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        signed: true,
        maxAge: config.session.maxAge,
      });

      res.redirect('/admin/dashboard');
    } catch (error) {
      securityLogger.error({ error }, 'Login error');
      res.render('admin/login', {
        error: 'Une erreur est survenue',
        csrfToken: req.csrfToken,
      });
    }
  }

  async logout(req: Request, res: Response): Promise<void> {
    const sessionId = req.signedCookies[SESSION_COOKIE] as string | undefined;
    const userId = req.user?.id;

    if (sessionId) {
      await authService.logout(sessionId, userId);
    }

    res.clearCookie(SESSION_COOKIE, SESSION_COOKIE_OPTIONS);

    if (userId) {
      securityLogger.info({ userId, ip: req.ip }, 'User logged out');
    }

    res.redirect('/admin/login');
  }
}

export const authController = new AuthController();
