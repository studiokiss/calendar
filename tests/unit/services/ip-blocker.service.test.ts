import { describe, it, expect, vi, beforeEach } from 'vitest';
import { IpBlockerService } from '../../../src/features/auth/ip-blocker.service.js';

// Mock the auth repository
vi.mock('../../../src/features/auth/auth.repository.js', () => ({
  authRepository: {
    countRecentFailedAttemptsByIp: vi.fn(),
  },
}));

// Mock the logger
vi.mock('../../../src/infrastructure/logger/index.js', () => ({
  logger: {
    child: () => ({
      warn: vi.fn(),
      info: vi.fn(),
      error: vi.fn(),
    }),
  },
}));

import { authRepository } from '../../../src/features/auth/auth.repository.js';

describe('IpBlockerService', () => {
  let service: IpBlockerService;
  const mockCountFailedAttempts = vi.mocked(authRepository.countRecentFailedAttemptsByIp);

  beforeEach(() => {
    vi.clearAllMocks();
    service = new IpBlockerService();
  });

  describe('checkIpBlock', () => {
    it('should return not blocked when no failed attempts', async () => {
      mockCountFailedAttempts.mockResolvedValue(0);

      const result = await service.checkIpBlock('192.168.1.1');

      expect(result.blocked).toBe(false);
      expect(result.remainingAttempts).toBe(20);
      expect(result.blockedUntil).toBeUndefined();
    });

    it('should return remaining attempts correctly', async () => {
      mockCountFailedAttempts.mockResolvedValue(5);

      const result = await service.checkIpBlock('192.168.1.1');

      expect(result.blocked).toBe(false);
      expect(result.remainingAttempts).toBe(15);
    });

    it('should block IP at exactly 20 attempts', async () => {
      mockCountFailedAttempts.mockResolvedValue(20);

      const result = await service.checkIpBlock('192.168.1.1');

      expect(result.blocked).toBe(true);
      expect(result.remainingAttempts).toBe(0);
      expect(result.blockedUntil).toBeInstanceOf(Date);
    });

    it('should block IP when attempts exceed limit', async () => {
      mockCountFailedAttempts.mockResolvedValue(25);

      const result = await service.checkIpBlock('192.168.1.1');

      expect(result.blocked).toBe(true);
      expect(result.remainingAttempts).toBe(0);
    });

    it('should not block IP at 19 attempts', async () => {
      mockCountFailedAttempts.mockResolvedValue(19);

      const result = await service.checkIpBlock('192.168.1.1');

      expect(result.blocked).toBe(false);
      expect(result.remainingAttempts).toBe(1);
    });

    it('should set blockedUntil to 1 hour in future', async () => {
      mockCountFailedAttempts.mockResolvedValue(20);
      const now = Date.now();

      const result = await service.checkIpBlock('192.168.1.1');

      expect(result.blockedUntil).toBeInstanceOf(Date);
      // Should be approximately 1 hour from now
      const expectedTime = now + 60 * 60 * 1000;
      const actualTime = result.blockedUntil!.getTime();
      expect(actualTime).toBeGreaterThanOrEqual(expectedTime - 1000);
      expect(actualTime).toBeLessThanOrEqual(expectedTime + 1000);
    });

    it('should call repository with correct window', async () => {
      mockCountFailedAttempts.mockResolvedValue(0);

      await service.checkIpBlock('10.0.0.1');

      expect(mockCountFailedAttempts).toHaveBeenCalledWith('10.0.0.1', 60 * 60 * 1000);
    });
  });

  describe('getFailedAttemptCount', () => {
    it('should return failed attempt count from repository', async () => {
      mockCountFailedAttempts.mockResolvedValue(7);

      const result = await service.getFailedAttemptCount('192.168.1.1');

      expect(result).toBe(7);
    });

    it('should call repository with correct IP and window', async () => {
      mockCountFailedAttempts.mockResolvedValue(0);

      await service.getFailedAttemptCount('172.16.0.1');

      expect(mockCountFailedAttempts).toHaveBeenCalledWith('172.16.0.1', 60 * 60 * 1000);
    });
  });
});
