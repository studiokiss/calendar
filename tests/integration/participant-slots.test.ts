import { describe, it, expect, beforeEach } from 'vitest';
import { getDb } from '../../src/infrastructure/database/index.js';
import { users, events } from '../../src/infrastructure/database/schema.js';
import { participantService } from '../../src/features/participant/participant.service.js';
import { participantRepository } from '../../src/features/participant/participant.repository.js';
import { createTestUserData, createTestEventData } from '../helpers/fixtures.js';

// Événement de test : 2026-01-20 → 2026-01-22, 09:00 → 18:00
const VALID = { '2026-01-20': ['09:00', '09:30'] };
const XSS_SLOT = { '2026-01-20': ["09:00' autofocus onfocus='alert(1)"] };

describe("Créneaux acceptés : uniquement ceux de l'événement", () => {
  let userId: string;
  let eventId: string;
  let shareToken: string;

  beforeEach(async () => {
    const db = getDb();
    const user = await createTestUserData();
    await db.insert(users).values(user);
    const event = createTestEventData(user.id);
    await db.insert(events).values(event);
    userId = user.id;
    eventId = event.id;
    shareToken = event.shareToken;
  });

  it('accepte des créneaux de l’événement', async () => {
    const created = await participantService.create(shareToken, { name: 'Alice', availabilities: VALID });
    expect(created.availabilities).toEqual(VALID);
  });

  it.each([
    ['une date hors événement', { '2026-02-01': ['09:00'] }],
    ['une heure hors plage', { '2026-01-20': ['20:00'] }],
    ['une valeur injectée', XSS_SLOT],
  ])('refuse à la création %s, sans créer de participant', async (_label, availabilities) => {
    await expect(
      participantService.create(shareToken, { name: 'Mallory', availabilities })
    ).rejects.toMatchObject({ statusCode: 400 });

    expect(await participantRepository.findByEventAndName(eventId, 'Mallory')).toBeFalsy();
  });

  it('refuse la mise à jour publique sans toucher aux réponses existantes', async () => {
    const created = await participantService.create(shareToken, { name: 'Bob', availabilities: VALID });

    await expect(
      participantService.update(shareToken, created.editToken as string, { availabilities: XSS_SLOT })
    ).rejects.toMatchObject({ statusCode: 400 });

    const stored = await participantRepository.findAvailabilitiesByParticipant(created.id);
    expect(stored.map((a) => a.timeSlot).sort()).toEqual(['09:00', '09:30']);
  });

  it("refuse la mise à jour par l'admin", async () => {
    const created = await participantService.create(shareToken, { name: 'Carol', availabilities: VALID });

    await expect(
      participantService.updateAvailabilitiesByAdmin(eventId, created.id, userId, { '2026-01-20': ['23:30'] })
    ).rejects.toMatchObject({ statusCode: 400 });
  });
});
