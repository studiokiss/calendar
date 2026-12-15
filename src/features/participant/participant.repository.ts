import { eq, and, count, desc } from 'drizzle-orm';
import { getDb } from '../../infrastructure/database/index.js';
import {
  participants,
  availabilities,
  type Participant,
  type NewParticipant,
  type Availability,
  type NewAvailability,
} from './participant.schema.js';
import { events } from '../event/event.schema.js';

export class ParticipantRepository {
  // ============ PARTICIPANTS CRUD ============

  async create(data: NewParticipant): Promise<Participant> {
    const db = getDb();
    const result = await db.insert(participants).values(data).returning();
    const participant = result[0];
    if (!participant) throw new Error('Failed to create participant');
    return participant;
  }

  async findById(id: string): Promise<Participant | undefined> {
    const db = getDb();
    const result = await db.select().from(participants).where(eq(participants.id, id)).limit(1);
    return result[0];
  }

  async findByEventId(eventId: string): Promise<Participant[]> {
    const db = getDb();
    return db
      .select()
      .from(participants)
      .where(eq(participants.eventId, eventId))
      .orderBy(desc(participants.createdAt));
  }

  async findByEventAndName(eventId: string, name: string): Promise<Participant | undefined> {
    const db = getDb();
    const result = await db
      .select()
      .from(participants)
      .where(and(eq(participants.eventId, eventId), eq(participants.name, name)))
      .limit(1);
    return result[0];
  }

  async findByEventAndEditToken(
    eventId: string,
    editToken: string
  ): Promise<Participant | undefined> {
    const db = getDb();
    const result = await db
      .select()
      .from(participants)
      .where(and(eq(participants.eventId, eventId), eq(participants.editToken, editToken)))
      .limit(1);
    return result[0];
  }

  async update(
    id: string,
    data: Partial<Omit<Participant, 'id' | 'createdAt'>>
  ): Promise<Participant | undefined> {
    const db = getDb();
    const result = await db
      .update(participants)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(participants.id, id))
      .returning();
    return result[0];
  }

  async delete(id: string): Promise<void> {
    const db = getDb();
    await db.delete(participants).where(eq(participants.id, id));
  }

  // ============ PARTICIPANTS WITH RELATIONS ============

  async findByIdWithAvailabilities(id: string) {
    const db = getDb();
    return db.query.participants.findFirst({
      where: eq(participants.id, id),
      with: {
        availabilities: true,
      },
    });
  }

  async findByEventWithAvailabilities(eventId: string) {
    const db = getDb();
    return db.query.participants.findMany({
      where: eq(participants.eventId, eventId),
      orderBy: desc(participants.createdAt),
      with: {
        availabilities: true,
      },
    });
  }

  // ============ AVAILABILITIES CRUD ============

  async createAvailability(data: NewAvailability): Promise<Availability> {
    const db = getDb();
    const result = await db.insert(availabilities).values(data).returning();
    const availability = result[0];
    if (!availability) throw new Error('Failed to create availability');
    return availability;
  }

  async createAvailabilities(data: NewAvailability[]): Promise<Availability[]> {
    if (data.length === 0) return [];
    const db = getDb();
    return db.insert(availabilities).values(data).returning();
  }

  async findAvailabilitiesByParticipant(participantId: string): Promise<Availability[]> {
    const db = getDb();
    return db.select().from(availabilities).where(eq(availabilities.participantId, participantId));
  }

  async deleteAvailabilitiesByParticipant(participantId: string): Promise<void> {
    const db = getDb();
    await db.delete(availabilities).where(eq(availabilities.participantId, participantId));
  }

  replaceAvailabilities(participantId: string, data: NewAvailability[]): Availability[] {
    const db = getDb();

    // Transaction : un échec entre le delete et l'insert ferait perdre toutes
    // les réponses du participant. better-sqlite3 n'accepte que du synchrone ici.
    return db.transaction((tx) => {
      tx.delete(availabilities).where(eq(availabilities.participantId, participantId)).run();
      if (data.length === 0) return [];
      return tx.insert(availabilities).values(data).returning().all();
    });
  }

  // ============ STATS ============

  async countByEvent(eventId: string): Promise<number> {
    const db = getDb();
    const result = await db
      .select({ count: count() })
      .from(participants)
      .where(eq(participants.eventId, eventId));
    return result[0]?.count ?? 0;
  }

  async countByUser(userId: string): Promise<number> {
    const db = getDb();
    const result = await db
      .select({ count: count() })
      .from(participants)
      .innerJoin(events, eq(participants.eventId, events.id))
      .where(eq(events.createdBy, userId));
    return result[0]?.count ?? 0;
  }
}

export const participantRepository = new ParticipantRepository();
