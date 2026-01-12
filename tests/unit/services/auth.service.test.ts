import { describe, it, expect } from 'vitest';
import {
  hashPassword,
  verifyPassword,
  generateApiKey,
} from '../../../src/infrastructure/crypto/index.js';

describe('Auth Service Crypto', () => {
  describe('Password hashing', () => {
    it('should hash and verify password correctly', async () => {
      const password = 'SecurePassword123!';
      const hash = await hashPassword(password);

      const isValid = await verifyPassword(hash, password);
      expect(isValid).toBe(true);
    });

    it('should reject wrong password', async () => {
      const password = 'SecurePassword123!';
      const hash = await hashPassword(password);

      const isValid = await verifyPassword(hash, 'WrongPassword');
      expect(isValid).toBe(false);
    });

    it('should handle unicode passwords', async () => {
      const password = 'Pässwörd🔐123!';
      const hash = await hashPassword(password);

      const isValid = await verifyPassword(hash, password);
      expect(isValid).toBe(true);
    });

    it('should handle long passwords', async () => {
      const password = 'a'.repeat(100);
      const hash = await hashPassword(password);

      const isValid = await verifyPassword(hash, password);
      expect(isValid).toBe(true);
    });
  });

  describe('API key generation', () => {
    it('should generate unique API keys', () => {
      const key1 = generateApiKey();
      const key2 = generateApiKey();

      expect(key1).not.toBe(key2);
    });

    it('should generate URL-safe keys', () => {
      const key = generateApiKey();

      expect(key).toMatch(/^[a-zA-Z0-9_-]+$/);
    });

    it('should generate keys of sufficient length', () => {
      const key = generateApiKey();

      // 32 bytes base64url encoded = ~43 chars
      expect(key.length).toBeGreaterThanOrEqual(40);
    });
  });
});
