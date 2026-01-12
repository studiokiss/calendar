import { Router } from 'express';
import { authRoutes } from '../../features/auth/index.js';
import { adminRoutes } from '../../features/admin/index.js';
import { publicRoutes } from '../../features/public/index.js';
import { participantRoutes } from '../../features/participant/participant.routes.js';
import { healthRoutes } from '../../features/health/index.js';
import { apiRouter } from './api.routes.js';

const router = Router();

// === HEALTH CHECK ===
router.use(healthRoutes);

// === ROUTES ADMIN (Cookie Session) ===
// Auth routes (login, logout)
router.use('/admin', authRoutes);

// Admin dashboard routes (protected)
router.use('/admin', adminRoutes);

// === ROUTES API (Bearer Token) ===
router.use('/api/v1', apiRouter);

// === ROUTES PUBLIQUES (Aucune auth) ===
// Public vote form: GET/POST /e/:token
router.use('/e', publicRoutes);

// Participant API operations: POST/PUT/GET /e/:token/participants
router.use('/e', participantRoutes);

export default router;
