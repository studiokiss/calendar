import { describe, it, expect, beforeEach } from 'vitest';
import { getDb } from '../../src/infrastructure/database/index.js';
import { users, events, participants } from '../../src/infrastructure/database/schema.js';
import { generateId } from '../../src/infrastructure/crypto/index.js';
import { participantRepository } from '../../src/features/participant/participant.repository.js';
import { createTestUserData, createTestEventData, createTestParticipantData } from '../helpers/fixtures.js';

describe('participantRepository.replaceAvailabilities', () => {
  let participantId: string;

  beforeEach(async () => {
    const db = getDb();
    const user = await createTestUserData();
    await db.insert(users).values(user);
    const event = createTestEventData(user.id);
    await db.insert(events).values(event);

    participantId = generateId();
    await db.insert(participants).values({ id: participantId, ...createTestParticipantData(event.id) });
    participantRepository.replaceAvailabilities(participantId, [
      { id: generateId(), participantId, date: '2026-01-20', timeSlot: '09:00' },
    ]);
  });

  it('remplace les disponibilités existantes', async () => {
    participantRepository.replaceAvailabilities(participantId, [
      { id: generateId(), participantId, date: '2026-01-21', timeSlot: '10:00' },
    ]);

    const stored = await participantRepository.findAvailabilitiesByParticipant(participantId);
    expect(stored.map((a) => a.date)).toEqual(['2026-01-21']);
  });

  it("conserve les anciennes disponibilités si l'insertion échoue", async () => {
    const duplicateId = generateId();

    expect(() =>
      participantRepository.replaceAvailabilities(participantId, [
        { id: duplicateId, participantId, date: '2026-01-21', timeSlot: '10:00' },
        { id: duplicateId, participantId, date: '2026-01-21', timeSlot: '10:30' },
      ])
    ).toThrow();

    const stored = await participantRepository.findAvailabilitiesByParticipant(participantId);
    expect(stored.map((a) => a.date)).toEqual(['2026-01-20']);
  });
});
