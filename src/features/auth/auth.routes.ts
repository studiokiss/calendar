import { Router } from 'express';
import { authController } from './auth.controller.js';
import { guestOnly } from '../../infrastructure/http/middlewares/auth.middleware.js';
import { csrfProtection } from '../../infrastructure/http/middlewares/csrf.middleware.js';
import { loginRateLimit } from '../../infrastructure/http/middlewares/rate-limit.middleware.js';

export const authRoutes = Router();

// === Guest routes (not authenticated) ===

// GET /admin/login - Show login form
authRoutes.get(
  '/login',
  guestOnly,
  csrfProtection,
  authController.showLoginForm.bind(authController)
);

// POST /admin/login - Process login
authRoutes.post(
  '/login',
  guestOnly,
  csrfProtection,
  loginRateLimit,
  authController.login.bind(authController)
);

// === Authenticated routes ===

// POST /admin/logout - Logout
authRoutes.post(
  '/logout',
  csrfProtection,
  authController.logout.bind(authController)
);

// GET /admin - Redirect to login or dashboard
authRoutes.get('/', (req, res) => {
  const sessionId = (req.signedCookies as Record<string, string | undefined>).sid;
  if (sessionId) {
    res.redirect('/admin/dashboard');
  } else {
    res.redirect('/admin/login');
  }
});
