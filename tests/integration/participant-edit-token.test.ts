import { describe, it, expect, beforeEach } from 'vitest';
import { getDb } from '../../src/infrastructure/database/index.js';
import { users, events } from '../../src/infrastructure/database/schema.js';
import { participantService } from '../../src/features/participant/participant.service.js';
import { participantRepository } from '../../src/features/participant/participant.repository.js';
import { createTestUserData, createTestEventData } from '../helpers/fixtures.js';

// Autorisation d'édition : seul le porteur du editToken peut modifier sa
// réponse. Connaître le lien de l'événement (shareToken) ne suffit pas.
const SLOTS_A = { '2026-01-20': ['09:00', '09:30'] };
const SLOTS_B = { '2026-01-21': ['14:00'] };

describe('Édition participant : autorisation par editToken', () => {
  let userId: string;
  let shareToken: string;

  beforeEach(async () => {
    const db = getDb();
    const user = await createTestUserData();
    await db.insert(users).values(user);
    const event = createTestEventData(user.id);
    await db.insert(events).values(event);
    userId = user.id;
    shareToken = event.shareToken;
  });

  it('create renvoie un editToken secret', async () => {
    const created = await participantService.create(shareToken, { name: 'Alice', availabilities: SLOTS_A });
    expect(created.editToken).toMatch(/^[a-f0-9]{32}$/);
  });

  it('accepte la mise à jour avec le bon editToken', async () => {
    const created = await participantService.create(shareToken, { name: 'Alice', availabilities: SLOTS_A });
    const updated = await participantService.update(shareToken, created.editToken as string, { availabilities: SLOTS_B });
    expect(updated.id).toBe(created.id);
    expect(updated.availabilities).toEqual(SLOTS_B);
  });

  it('refuse la mise à jour avec un editToken inconnu', async () => {
    const created = await participantService.create(shareToken, { name: 'Alice', availabilities: SLOTS_A });

    await expect(
      participantService.update(shareToken, 'f'.repeat(32), { availabilities: SLOTS_B })
    ).rejects.toMatchObject({ statusCode: 404 });

    const stored = await participantRepository.findAvailabilitiesByParticipant(created.id);
    expect(stored.map((a) => a.timeSlot).sort()).toEqual(['09:00', '09:30']);
  });

  it('refuse un editToken vide', async () => {
    await participantService.create(shareToken, { name: 'Alice', availabilities: SLOTS_A });
    await expect(
      participantService.update(shareToken, '', { availabilities: SLOTS_B })
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it("refuse le editToken d'un participant d'un autre événement", async () => {
    const db = getDb();
    const otherEvent = createTestEventData(userId);
    await db.insert(events).values(otherEvent);

    const victim = await participantService.create(shareToken, { name: 'Alice', availabilities: SLOTS_A });

    // Le token de la victime, utilisé sur le lien d'un autre événement, ne doit
    // pas donner accès à sa réponse.
    await expect(
      participantService.update(otherEvent.shareToken, victim.editToken as string, { availabilities: SLOTS_B })
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it('getByEditToken ne renvoie pas le participant pour un token erroné', async () => {
    await participantService.create(shareToken, { name: 'Alice', availabilities: SLOTS_A });
    await expect(
      participantService.getByEditToken(shareToken, 'a'.repeat(32))
    ).rejects.toMatchObject({ statusCode: 404 });
  });
});
