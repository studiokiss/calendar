import type { RequestContext } from './common.js';
import type { User } from '../../features/auth/auth.repository.js';

declare global {
  namespace Express {
    interface Request {
      context: RequestContext;
      csrfToken?: string;
      user?: Omit<User, 'passwordHash' | 'apiKeyHash'>;
    }
  }
}

export {};
