import express, { type Express } from 'express';
import helmet from 'helmet';
import hpp from 'hpp';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import path from 'path';
import { fileURLToPath } from 'url';

import { config } from './infrastructure/config/index.js';
import {
  securityMiddleware,
  globalRateLimit,
  errorHandler,
  notFoundHandler,
} from './infrastructure/http/middlewares/index.js';
import router from './infrastructure/http/router.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp(): Express {
  const app = express();

  // Trust proxy for rate limiting behind reverse proxy
  app.set('trust proxy', 1);

  // Disable X-Powered-By header
  app.disable('x-powered-by');

  // Configure EJS
  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, 'views'));

  // === SECURITY MIDDLEWARES ===

  // Helmet - Security headers
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:'],
          fontSrc: ["'self'"],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
          frameAncestors: ["'none'"],
          upgradeInsecureRequests: [],
        },
      },
      crossOriginEmbedderPolicy: true,
      crossOriginOpenerPolicy: { policy: 'same-origin' },
      crossOriginResourcePolicy: { policy: 'same-origin' },
      dnsPrefetchControl: { allow: false },
      hsts: {
        maxAge: 31536000,
        includeSubDomains: true,
        preload: true,
      },
      originAgentCluster: true,
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    })
  );

  // Permissions-Policy header
  app.use((_req, res, next) => {
    res.setHeader(
      'Permissions-Policy',
      'accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=()'
    );
    next();
  });

  // HTTP Parameter Pollution protection
  app.use(hpp());

  // Compression
  app.use(compression());

  // Parsing
  app.use(express.json({ limit: '10kb' }));
  app.use(express.urlencoded({ extended: true, limit: '10kb' }));
  app.use(cookieParser(config.session.secret));

  // Global rate limiting
  app.use(globalRateLimit);

  // Custom security middleware (request ID, etc.)
  app.use(securityMiddleware);

  // Static files with cache
  app.use(
    '/assets',
    express.static(path.join(__dirname, '../public'), {
      maxAge: '1d',
      etag: true,
    })
  );

  // === ROUTES ===
  app.use(router);

  // === ERROR HANDLING ===
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
