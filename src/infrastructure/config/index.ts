import { appConfig } from './app.config.js';
import { securityConfig } from './security.config.js';
import { databaseConfig } from './database.config.js';

export const config = {
  ...appConfig,
  session: securityConfig.session,
  jwt: securityConfig.jwt,
  admin: securityConfig.admin,
  rateLimit: securityConfig.rateLimit,
  webhook: securityConfig.webhook,
  database: databaseConfig,
} as const;

export type Config = typeof config;
