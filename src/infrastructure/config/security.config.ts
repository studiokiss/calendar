function requireEnvInProd(name: string, defaultValue: string): string {
  const value = process.env[name];
  if (!value && process.env.NODE_ENV === 'production') {
    throw new Error(`Missing required environment variable in production: ${name}`);
  }
  return value ?? defaultValue;
}

export const securityConfig = {
  session: {
    secret: requireEnvInProd(
      'SESSION_SECRET',
      'dev-session-secret-not-for-production-use-only-for-development'
    ),
    maxAge: 24 * 60 * 60 * 1000, // 24 hours
  },
  jwt: {
    secret: requireEnvInProd(
      'JWT_SECRET',
      'dev-jwt-secret-not-for-production-use-only-for-development'
    ),
    expiresIn: '7d',
  },
  admin: {
    username: process.env.ADMIN_USERNAME ?? 'admin',
    passwordHash: process.env.ADMIN_PASSWORD_HASH ?? '',
  },
  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS ?? '60000', 10),
    maxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS ?? '60', 10),
  },
  webhook: {
    secret: requireEnvInProd('WEBHOOK_SECRET', 'dev-webhook-secret'),
    timeoutMs: parseInt(process.env.WEBHOOK_TIMEOUT_MS ?? '5000', 10),
    maxRetries: parseInt(process.env.WEBHOOK_MAX_RETRIES ?? '3', 10),
  },
} as const;
