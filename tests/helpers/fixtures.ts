import { hashPassword } from '../../src/infrastructure/crypto/index.js';
import { generateId, generateShareToken, generateWebhookSecret, generateEditToken } from '../../src/infrastructure/crypto/index.js';
import type { NewUser, NewEvent, NewParticipant } from '../../src/infrastructure/database/schema.js';

export const testUserCredentials = {
  username: 'testadmin',
  password: 'Test@Password123!',
};

export async function createTestUserData(): Promise<NewUser> {
  const passwordHash = await hashPassword(testUserCredentials.password);
  return {
    id: generateId(),
    username: testUserCredentials.username,
    passwordHash,
  };
}

export function createTestEventData(userId: string): NewEvent {
  return {
    id: generateId(),
    shareToken: generateShareToken(),
    title: 'Test Event',
    description: 'Test event description',
    dates: JSON.stringify(['2026-01-20', '2026-01-21', '2026-01-22']),
    timeStart: '09:00',
    timeEnd: '18:00',
    webhookUrl: null,
    webhookSecret: null,
    createdBy: userId,
  };
}

export function createTestEventWithWebhookData(userId: string): NewEvent {
  return {
    id: generateId(),
    shareToken: generateShareToken(),
    title: 'Test Event with Webhook',
    description: 'Test event with webhook',
    dates: JSON.stringify(['2026-01-20', '2026-01-21']),
    timeStart: '10:00',
    timeEnd: '16:00',
    webhookUrl: 'https://example.com/webhook',
    webhookSecret: generateWebhookSecret(),
    createdBy: userId,
  };
}

export function createTestParticipantData(eventId: string): Omit<NewParticipant, 'id'> {
  return {
    eventId,
    name: 'Test Participant',
    email: 'participant@example.com',
    editToken: generateEditToken(),
    ipAddress: '127.0.0.1',
    userAgent: 'Test Agent',
  };
}

export function createTestAvailabilities() {
  return {
    '2026-01-20': ['09:00', '09:30', '10:00'],
    '2026-01-21': ['14:00', '14:30', '15:00'],
  };
}
