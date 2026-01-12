import { createHmac, randomUUID, timingSafeEqual } from 'crypto';
import { authRepository, type User } from './auth.repository.js';
import { ipBlockerService } from './ip-blocker.service.js';
import { hashPassword, verifyPassword } from '../../infrastructure/crypto/hash.js';
import { generateSessionId, generateApiKey } from '../../infrastructure/crypto/token.js';
import { config } from '../../infrastructure/config/index.js';
import { logger } from '../../infrastructure/logger/index.js';

export interface LoginResult {
  success: boolean;
  error?: string;
  user?: Omit<User, 'passwordHash' | 'apiKeyHash'>;
  sessionId?: string;
}

export interface CreateUserData {
  username: string;
  password: string;
}

const LOCK_DURATION_MS = 15 * 60 * 1000; // 15 minutes
const MAX_FAILED_ATTEMPTS = 5;

export class AuthService {
  async login(
    username: string,
    password: string,
    ip: string,
    userAgent: string
  ): Promise<LoginResult> {
    const securityLogger = logger.child({ component: 'auth', action: 'login' });

    // 0. Check IP blocking first
    const ipStatus = await ipBlockerService.checkIpBlock(ip);
    if (ipStatus.blocked) {
      securityLogger.warn({ ip }, 'Login attempt from blocked IP');
      return { success: false, error: 'Trop de tentatives. Réessayez plus tard.' };
    }

    // 1. Find user
    const user = await authRepository.findUserByUsername(username);

    // 2. Check if account is locked (even if user doesn't exist - timing constant)
    if (user?.lockedUntil && user.lockedUntil > new Date()) {
      await this.logAttempt(ip, username, false, userAgent);
      securityLogger.warn({ ip, username }, 'Login attempt on locked account');
      return { success: false, error: 'Compte temporairement verrouillé' };
    }

    // 3. Verify password
    let validPassword = false;
    if (user) {
      try {
        validPassword = await verifyPassword(user.passwordHash, password);
      } catch (error) {
        securityLogger.error({ error, userId: user.id }, 'Password verification error - possible hash corruption');
        validPassword = false;
      }
    } else {
      // Simulate verification time to prevent timing attacks
      await hashPassword('dummy-password-for-timing');
    }

    if (!validPassword) {
      await this.handleFailedLogin(user, ip, username, userAgent, securityLogger);
      return { success: false, error: 'Identifiants incorrects' };
    }

    // 4. Successful login - user is guaranteed to exist here
    if (!user) throw new Error('User must exist after successful password verification');
    const validUser = user;
    const sessionId = await this.handleSuccessfulLogin(validUser, ip, userAgent, securityLogger);

    return {
      success: true,
      user: this.sanitizeUser(validUser),
      sessionId,
    };
  }

  async logout(sessionId: string, userId?: string): Promise<void> {
    const securityLogger = logger.child({ component: 'auth', action: 'logout' });

    await authRepository.deleteSession(sessionId);

    if (userId) {
      securityLogger.info({ userId }, 'User logged out');
    }
  }

  async validateSession(
    sessionId: string,
    ip: string,
    userAgent: string
  ): Promise<User | null> {
    const session = await authRepository.findSessionById(sessionId);

    if (!session) {
      return null;
    }

    // Verify integrity (User-Agent hash must match)
    const currentUaHash = this.hashString(userAgent);
    if (session.userAgentHash !== currentUaHash) {
      const securityLogger = logger.child({ component: 'auth', action: 'session-validation' });
      securityLogger.warn(
        {
          sessionId,
          userId: session.userId,
          expectedUa: session.userAgentHash,
          actualUa: currentUaHash,
        },
        'Possible session hijacking - UA mismatch'
      );
      await authRepository.deleteSession(sessionId);
      return null;
    }

    const user = await authRepository.findUserById(session.userId);
    return user ?? null;
  }

  async createUser(data: CreateUserData): Promise<User> {
    const passwordHash = await hashPassword(data.password);
    const id = randomUUID();

    return authRepository.createUser({
      id,
      username: data.username,
      passwordHash,
    });
  }

  async createUserWithApiKey(
    data: CreateUserData
  ): Promise<{ user: User; apiKey: string }> {
    const passwordHash = await hashPassword(data.password);
    const id = randomUUID();
    const apiKey = generateApiKey();
    const apiKeyHash = this.hashApiKey(apiKey);

    const user = await authRepository.createUser({
      id,
      username: data.username,
      passwordHash,
      apiKeyHash,
    });

    return { user, apiKey };
  }

  async validateApiKey(apiKey: string): Promise<User | null> {
    const apiKeyHash = this.hashApiKey(apiKey);

    // Fetch all users with API keys for timing-safe comparison
    const usersWithApiKey = await authRepository.findUsersWithApiKey();

    // Use timing-safe comparison to prevent timing attacks
    let matchedUser: User | null = null;
    for (const user of usersWithApiKey) {
      if (user.apiKeyHash && this.timingSafeCompare(user.apiKeyHash, apiKeyHash)) {
        matchedUser = user;
      }
    }

    return matchedUser;
  }

  private timingSafeCompare(a: string, b: string): boolean {
    if (a.length !== b.length) {
      const dummy = Buffer.from(a);
      timingSafeEqual(dummy, dummy);
      return false;
    }
    return timingSafeEqual(Buffer.from(a), Buffer.from(b));
  }

  private async handleFailedLogin(
    user: User | undefined,
    ip: string,
    username: string,
    userAgent: string,
    securityLogger: typeof logger
  ): Promise<void> {
    await this.logAttempt(ip, username, false, userAgent);

    if (user) {
      const attempts = await authRepository.incrementFailedAttempts(user.id);

      if (attempts >= MAX_FAILED_ATTEMPTS) {
        const lockUntil = new Date(Date.now() + LOCK_DURATION_MS);
        await authRepository.lockUser(user.id, lockUntil);
        securityLogger.warn(
          { userId: user.id, attempts, lockedUntil: lockUntil.toISOString() },
          'Account locked after too many failed attempts'
        );
      }
    }

    securityLogger.warn({ ip, username }, 'Failed login attempt');
  }

  private async handleSuccessfulLogin(
    user: User,
    ip: string,
    userAgent: string,
    securityLogger: typeof logger
  ): Promise<string> {
    // Update last login info and reset failed attempts
    await authRepository.updateLastLogin(user.id, this.hashString(ip));

    // Log attempt
    await this.logAttempt(ip, user.username, true, userAgent);

    // Create session
    const sessionId = generateSessionId();
    const expiresAt = new Date(Date.now() + config.session.maxAge);

    await authRepository.createSession({
      id: sessionId,
      userId: user.id,
      ipHash: this.hashString(ip),
      userAgentHash: this.hashString(userAgent),
      expiresAt,
    });

    securityLogger.info({ userId: user.id, ip }, 'Successful login');

    return sessionId;
  }

  private async logAttempt(
    ip: string,
    username: string | null,
    success: boolean,
    userAgent: string
  ): Promise<void> {
    await authRepository.createLoginAttempt({
      id: randomUUID(),
      ipAddress: ip,
      username,
      success,
      userAgent,
    });
  }

  private sanitizeUser(user: User): Omit<User, 'passwordHash' | 'apiKeyHash'> {
    const { passwordHash: _ph, apiKeyHash: _ak, ...sanitized } = user;
    return sanitized;
  }

  private hashString(str: string): string {
    // Use HMAC-SHA256 with session secret for secure hashing
    return createHmac('sha256', config.session.secret)
      .update(str)
      .digest('hex')
  }

  private hashApiKey(key: string): string {
    return createHmac('sha256', config.session.secret).update(key).digest('hex');
  }

  // Cleanup methods
  async cleanupExpiredSessions(): Promise<number> {
    return authRepository.deleteExpiredSessions();
  }

  async cleanupOldLoginAttempts(): Promise<number> {
    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
    return authRepository.deleteOldLoginAttempts(thirtyDaysMs);
  }
}

export const authService = new AuthService();
