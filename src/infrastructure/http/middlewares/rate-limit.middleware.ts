import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import { config } from '../../config/index.js';

/**
 * Helper function to get IP key with IPv6 subnet support.
 * Uses ipKeyGenerator to properly handle IPv6 addresses by grouping them into /64 subnets,
 * preventing rate limit bypass through IPv6 address rotation.
 * Fallback to 127.0.0.1 when IP is unavailable (fail-secure: shares rate limit bucket).
 */
const getIpKey = (req: { ip?: string }) => ipKeyGenerator(req.ip ?? '127.0.0.1');

export const globalRateLimit = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.maxRequests,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: { message: 'Too many requests', code: 'TOO_MANY_REQUESTS' } },
  keyGenerator: getIpKey,
});

export const loginRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 attempts per window
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: { message: 'Too many login attempts, please try again later', code: 'TOO_MANY_REQUESTS' },
  },
  keyGenerator: getIpKey,
});

export const apiRateLimit = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 100, // 100 requests per minute
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: { message: 'API rate limit exceeded', code: 'TOO_MANY_REQUESTS' } },
  keyGenerator: (req) => {
    const token = req.headers.authorization?.split(' ')[1];
    return token ?? getIpKey(req);
  },
});

export const publicRateLimit = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 30, // 30 requests per minute for public endpoints
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: { message: 'Too many requests', code: 'TOO_MANY_REQUESTS' } },
  keyGenerator: getIpKey,
});

export const voteRateLimit = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 10, // 10 votes per minute max
  standardHeaders: true,
  legacyHeaders: false,
  message: 'Trop de soumissions, veuillez patienter',
  keyGenerator: getIpKey,
});

// Stricter rate limit for participant creation per event
// Prevents spam attacks on a single event
export const participantCreateRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 participants per IP per event per 15 minutes
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: { message: 'Trop de participations, veuillez patienter', code: 'TOO_MANY_REQUESTS' } },
  keyGenerator: (req) => {
    const ip = getIpKey(req);
    const rawToken = req.params.token ?? 'unknown';
    const token: string = Array.isArray(rawToken) ? rawToken.join(',') : rawToken;
    return `${ip}-${token}`; // Rate limit per IP per event
  },
});
