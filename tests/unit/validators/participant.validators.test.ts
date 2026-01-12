import { describe, it, expect } from 'vitest';
import {
  createParticipantSchema,
  updateParticipantSchema,
  participantIdSchema,
  shareTokenSchema,
  availabilitiesSchema,
} from '../../../src/features/participant/participant.validators.js';

describe('Participant Validators', () => {
  describe('availabilitiesSchema', () => {
    it('should accept valid availabilities', () => {
      const result = availabilitiesSchema.safeParse({
        '2026-01-15': ['09:00', '09:30', '10:00'],
        '2026-01-16': ['14:00', '14:30'],
      });
      expect(result.success).toBe(true);
    });

    it('should accept empty availabilities', () => {
      const result = availabilitiesSchema.safeParse({});
      expect(result.success).toBe(true);
    });

    it('should reject invalid date format', () => {
      const result = availabilitiesSchema.safeParse({
        '15-01-2026': ['09:00'],
      });
      expect(result.success).toBe(false);
    });

    it('should reject invalid time slot format', () => {
      const result = availabilitiesSchema.safeParse({
        '2026-01-15': ['9:00', '9:30'], // Missing leading zeros
      });
      expect(result.success).toBe(false);
    });

    it('should reject more than 48 slots per day', () => {
      const slots = Array.from({ length: 49 }, (_, i) =>
        `${String(Math.floor(i / 2)).padStart(2, '0')}:${i % 2 === 0 ? '00' : '30'}`
      );
      const result = availabilitiesSchema.safeParse({
        '2026-01-15': slots,
      });
      expect(result.success).toBe(false);
    });

    it('should reject more than 31 different dates', () => {
      const availabilities: Record<string, string[]> = {};
      for (let i = 1; i <= 32; i++) {
        availabilities[`2026-01-${String(i).padStart(2, '0')}`] = ['09:00'];
      }
      const result = availabilitiesSchema.safeParse(availabilities);
      expect(result.success).toBe(false);
    });
  });

  describe('createParticipantSchema', () => {
    const validParticipant = {
      name: 'John Doe',
      email: 'john@example.com',
      availabilities: {
        '2026-01-15': ['09:00', '09:30'],
      },
    };

    it('should accept valid participant', () => {
      const result = createParticipantSchema.safeParse(validParticipant);
      expect(result.success).toBe(true);
    });

    it('should require name', () => {
      const result = createParticipantSchema.safeParse({
        ...validParticipant,
        name: '',
      });
      expect(result.success).toBe(false);
    });

    it('should reject name > 100 chars', () => {
      const result = createParticipantSchema.safeParse({
        ...validParticipant,
        name: 'a'.repeat(101),
      });
      expect(result.success).toBe(false);
    });

    it('should sanitize name (trim + remove control chars)', () => {
      const result = createParticipantSchema.safeParse({
        ...validParticipant,
        name: '  John\x00Doe  ',
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.name).toBe('JohnDoe');
      }
    });

    it('should allow optional email', () => {
      const result = createParticipantSchema.safeParse({
        ...validParticipant,
        email: undefined,
      });
      expect(result.success).toBe(true);
    });

    it('should allow empty string email', () => {
      const result = createParticipantSchema.safeParse({
        ...validParticipant,
        email: '',
      });
      expect(result.success).toBe(true);
    });

    it('should validate email format', () => {
      const result = createParticipantSchema.safeParse({
        ...validParticipant,
        email: 'not-an-email',
      });
      expect(result.success).toBe(false);
    });

    it('should reject email > 254 chars', () => {
      const result = createParticipantSchema.safeParse({
        ...validParticipant,
        email: 'a'.repeat(250) + '@example.com',
      });
      expect(result.success).toBe(false);
    });

    it('should require availabilities', () => {
      const { availabilities, ...withoutAvail } = validParticipant;
      const result = createParticipantSchema.safeParse(withoutAvail);
      expect(result.success).toBe(false);
    });
  });

  describe('updateParticipantSchema', () => {
    it('should allow partial updates', () => {
      const result = updateParticipantSchema.safeParse({ name: 'New Name' });
      expect(result.success).toBe(true);
    });

    it('should allow empty object', () => {
      const result = updateParticipantSchema.safeParse({});
      expect(result.success).toBe(true);
    });

    it('should allow updating only availabilities', () => {
      const result = updateParticipantSchema.safeParse({
        availabilities: { '2026-01-20': ['10:00'] },
      });
      expect(result.success).toBe(true);
    });
  });

  describe('participantIdSchema', () => {
    it('should accept valid ID', () => {
      const result = participantIdSchema.safeParse({ id: 'abc123def456' });
      expect(result.success).toBe(true);
    });

    it('should reject empty ID', () => {
      const result = participantIdSchema.safeParse({ id: '' });
      expect(result.success).toBe(false);
    });
  });

  describe('shareTokenSchema', () => {
    it('should accept valid 16-char URL-safe token', () => {
      const result = shareTokenSchema.safeParse({ token: 'abcDEF123456_-xy' });
      expect(result.success).toBe(true);
    });

    it('should reject wrong length', () => {
      const result = shareTokenSchema.safeParse({ token: 'short' });
      expect(result.success).toBe(false);
    });

    it('should reject invalid characters', () => {
      const result = shareTokenSchema.safeParse({ token: 'abc!@#$%^&*()123' });
      expect(result.success).toBe(false);
    });
  });
});
