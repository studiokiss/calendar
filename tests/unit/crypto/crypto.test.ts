import { describe, it, expect } from 'vitest';
import {
  hashPassword,
  verifyPassword,
  generateId,
  generateShareToken,
  generateWebhookSecret,
  generateCsrfToken,
  generateApiKey,
} from '../../../src/infrastructure/crypto/index.js';

describe('Crypto Functions', () => {
  describe('hashPassword', () => {
    it('should hash password with Argon2id', async () => {
      const password = 'TestPassword123!';
      const hash = await hashPassword(password);

      expect(hash).toBeDefined();
      expect(hash).not.toBe(password);
      expect(hash).toContain('$argon2id$');
    });

    it('should generate different hashes for same password', async () => {
      const password = 'TestPassword123!';
      const hash1 = await hashPassword(password);
      const hash2 = await hashPassword(password);

      expect(hash1).not.toBe(hash2);
    });

    it('should handle unicode characters', async () => {
      const password = 'Password🔐éàü';
      const hash = await hashPassword(password);

      expect(hash).toBeDefined();
      expect(hash).toContain('$argon2id$');
    });
  });

  describe('verifyPassword', () => {
    it('should verify correct password', async () => {
      const password = 'TestPassword123!';
      const hash = await hashPassword(password);

      const isValid = await verifyPassword(hash, password);
      expect(isValid).toBe(true);
    });

    it('should reject incorrect password', async () => {
      const password = 'TestPassword123!';
      const hash = await hashPassword(password);

      const isValid = await verifyPassword(hash, 'WrongPassword');
      expect(isValid).toBe(false);
    });

    it('should reject empty password', async () => {
      const hash = await hashPassword('TestPassword123!');

      const isValid = await verifyPassword(hash, '');
      expect(isValid).toBe(false);
    });
  });

  describe('generateId', () => {
    it('should generate 32-character hex ID', () => {
      const id = generateId();

      expect(id).toHaveLength(32);
      expect(id).toMatch(/^[a-f0-9]{32}$/);
    });

    it('should generate unique IDs', () => {
      const ids = new Set<string>();
      for (let i = 0; i < 100; i++) {
        ids.add(generateId());
      }

      expect(ids.size).toBe(100);
    });
  });

  describe('generateShareToken', () => {
    it('should generate 16-character URL-safe token', () => {
      const token = generateShareToken();

      expect(token).toHaveLength(16);
      expect(token).toMatch(/^[a-zA-Z0-9_-]{16}$/);
    });

    it('should generate unique tokens', () => {
      const tokens = new Set<string>();
      for (let i = 0; i < 100; i++) {
        tokens.add(generateShareToken());
      }

      expect(tokens.size).toBe(100);
    });
  });

  describe('generateWebhookSecret', () => {
    it('should generate 64-character hex secret', () => {
      const secret = generateWebhookSecret();

      expect(secret).toHaveLength(64);
      expect(secret).toMatch(/^[a-f0-9]{64}$/);
    });

    it('should generate unique secrets', () => {
      const secrets = new Set<string>();
      for (let i = 0; i < 100; i++) {
        secrets.add(generateWebhookSecret());
      }

      expect(secrets.size).toBe(100);
    });
  });

  describe('generateCsrfToken', () => {
    it('should generate 64-character hex token', () => {
      const token = generateCsrfToken();

      expect(token).toHaveLength(64);
      expect(token).toMatch(/^[a-f0-9]{64}$/);
    });

    it('should generate unique tokens', () => {
      const tokens = new Set<string>();
      for (let i = 0; i < 100; i++) {
        tokens.add(generateCsrfToken());
      }

      expect(tokens.size).toBe(100);
    });
  });

  describe('generateApiKey', () => {
    it('should generate URL-safe base64 API key', () => {
      const apiKey = generateApiKey();

      // Base64url encoded 32 bytes = 43 characters
      expect(apiKey.length).toBeGreaterThanOrEqual(40);
      expect(apiKey).toMatch(/^[a-zA-Z0-9_-]+$/);
    });

    it('should generate unique keys', () => {
      const keys = new Set<string>();
      for (let i = 0; i < 100; i++) {
        keys.add(generateApiKey());
      }

      expect(keys.size).toBe(100);
    });
  });
});
