declare global {
  namespace NodeJS {
    interface ProcessEnv {
      NODE_ENV?: 'development' | 'production' | 'test';
      PORT?: string;
      LOG_LEVEL?: string;

      SESSION_SECRET?: string;
      JWT_SECRET?: string;
      ADMIN_USERNAME?: string;
      ADMIN_PASSWORD_HASH?: string;

      DATABASE_PATH?: string;

      WEBHOOK_SECRET?: string;
      WEBHOOK_TIMEOUT_MS?: string;
      WEBHOOK_MAX_RETRIES?: string;

      RATE_LIMIT_WINDOW_MS?: string;
      RATE_LIMIT_MAX_REQUESTS?: string;
    }
  }
}

export {};
