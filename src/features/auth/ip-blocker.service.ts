import { authRepository } from './auth.repository.js';
import { logger } from '../../infrastructure/logger/index.js';

const securityLogger = logger.child({ component: 'ip-blocker' });

const MAX_IP_ATTEMPTS = 20; // Max failed attempts per IP
const IP_BLOCK_WINDOW_MS = 60 * 60 * 1000; // 1 hour window

export interface IpBlockStatus {
  blocked: boolean;
  remainingAttempts: number;
  blockedUntil?: Date;
}

export class IpBlockerService {
  /**
   * Check if an IP is blocked due to too many failed login attempts
   */
  async checkIpBlock(ip: string): Promise<IpBlockStatus> {
    const failedCount = await authRepository.countRecentFailedAttemptsByIp(
      ip,
      IP_BLOCK_WINDOW_MS
    );

    if (failedCount >= MAX_IP_ATTEMPTS) {
      const blockedUntil = new Date(Date.now() + IP_BLOCK_WINDOW_MS);

      securityLogger.warn(
        { ip, failedCount, blockedUntil: blockedUntil.toISOString() },
        'IP blocked due to too many failed attempts'
      );

      return {
        blocked: true,
        remainingAttempts: 0,
        blockedUntil,
      };
    }

    return {
      blocked: false,
      remainingAttempts: MAX_IP_ATTEMPTS - failedCount,
    };
  }

  /**
   * Get the number of failed attempts for an IP
   */
  async getFailedAttemptCount(ip: string): Promise<number> {
    return authRepository.countRecentFailedAttemptsByIp(ip, IP_BLOCK_WINDOW_MS);
  }
}

export const ipBlockerService = new IpBlockerService();
