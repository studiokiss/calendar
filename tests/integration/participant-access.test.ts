import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { getDb } from '../../src/infrastructure/database/index.js';
import { users, events, participants } from '../../src/infrastructure/database/schema.js';
import { generateId } from '../../src/infrastructure/crypto/index.js';
import { createTestUserData, createTestEventData, createTestParticipantData } from '../helpers/fixtures.js';

describe('GET /e/:token/participants/:id - cloisonnement par événement', () => {
  const app = createApp();
  let tokenA: string;
  let tokenB: string;
  let participantOfA: string;

  beforeEach(async () => {
    const db = getDb();
    const user = await createTestUserData();
    await db.insert(users).values(user);

    const eventA = createTestEventData(user.id);
    const eventB = createTestEventData(user.id);
    await db.insert(events).values([eventA, eventB]);
    tokenA = eventA.shareToken;
    tokenB = eventB.shareToken;

    participantOfA = generateId();
    await db.insert(participants).values({ id: participantOfA, ...createTestParticipantData(eventA.id) });
  });

  it('renvoie le participant avec le token de son événement, sans email', async () => {
    const res = await request(app).get(`/e/${tokenA}/participants/${participantOfA}`);

    expect(res.status).toBe(200);
    expect(res.body.participant.id).toBe(participantOfA);
    expect(res.body.participant.email).toBeNull();
  });

  it("refuse l'accès avec le token d'un autre événement", async () => {
    const res = await request(app).get(`/e/${tokenB}/participants/${participantOfA}`);

    expect(res.status).toBe(404);
  });
});
