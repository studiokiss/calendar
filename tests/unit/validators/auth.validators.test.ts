import { describe, it, expect } from 'vitest';
import {
  loginSchema,
  createUserSchema,
} from '../../../src/features/auth/auth.validators.js';

describe('Auth Validators', () => {
  describe('loginSchema', () => {
    const validLogin = {
      username: 'admin',
      password: 'SecurePassword123!',
      _csrf: 'a'.repeat(64),
    };

    it('should accept valid login', () => {
      const result = loginSchema.safeParse(validLogin);
      expect(result.success).toBe(true);
    });

    it('should require username min 3 chars', () => {
      const result = loginSchema.safeParse({ ...validLogin, username: 'ab' });
      expect(result.success).toBe(false);
    });

    it('should reject username > 50 chars', () => {
      const result = loginSchema.safeParse({ ...validLogin, username: 'a'.repeat(51) });
      expect(result.success).toBe(false);
    });

    it('should only allow alphanumeric and underscore in username', () => {
      const result = loginSchema.safeParse({ ...validLogin, username: 'admin@test' });
      expect(result.success).toBe(false);
    });

    it('should require password min 8 chars', () => {
      const result = loginSchema.safeParse({ ...validLogin, password: '1234567' });
      expect(result.success).toBe(false);
    });

    it('should accept password with 8 chars', () => {
      const result = loginSchema.safeParse({ ...validLogin, password: '12345678' });
      expect(result.success).toBe(true);
    });

    it('should reject password > 128 chars', () => {
      const result = loginSchema.safeParse({ ...validLogin, password: 'a'.repeat(129) });
      expect(result.success).toBe(false);
    });

    it('should require CSRF token', () => {
      const { _csrf, ...withoutCsrf } = validLogin;
      const result = loginSchema.safeParse(withoutCsrf);
      expect(result.success).toBe(false);
    });
  });

  describe('createUserSchema', () => {
    const validUser = {
      username: 'newadmin',
      password: 'VerySecurePass123!',
      confirmPassword: 'VerySecurePass123!',
    };

    it('should accept valid user creation', () => {
      const result = createUserSchema.safeParse(validUser);
      expect(result.success).toBe(true);
    });

    it('should require password min 12 chars', () => {
      const result = createUserSchema.safeParse({
        ...validUser,
        password: 'Short123!',
        confirmPassword: 'Short123!',
      });
      expect(result.success).toBe(false);
    });

    it('should accept password with exactly 12 chars', () => {
      const result = createUserSchema.safeParse({
        ...validUser,
        password: '123456789012',
        confirmPassword: '123456789012',
      });
      expect(result.success).toBe(true);
    });

    it('should reject mismatched passwords', () => {
      const result = createUserSchema.safeParse({
        ...validUser,
        confirmPassword: 'DifferentPassword123!',
      });
      expect(result.success).toBe(false);
    });

    it('should validate username format', () => {
      const result = createUserSchema.safeParse({
        ...validUser,
        username: 'user with spaces',
      });
      expect(result.success).toBe(false);
    });
  });
});
