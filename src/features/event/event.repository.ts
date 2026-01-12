import { eq, and, desc, count } from 'drizzle-orm';
import { getDb } from '../../infrastructure/database/index.js';
import { events, type Event, type NewEvent } from './event.schema.js';
import { participants } from '../participant/participant.schema.js';
import { webhookLogs } from '../webhook/webhook.schema.js';

export class EventRepository {
  // ============ BASIC CRUD ============

  async create(data: NewEvent): Promise<Event> {
    const db = getDb();
    const result = await db.insert(events).values(data).returning();
    const event = result[0];
    if (!event) throw new Error('Failed to create event');
    return event;
  }

  async findById(id: string): Promise<Event | undefined> {
    const db = getDb();
    const result = await db.select().from(events).where(eq(events.id, id)).limit(1);
    return result[0];
  }

  async findByShareToken(token: string): Promise<Event | undefined> {
    const db = getDb();
    const result = await db.select().from(events).where(eq(events.shareToken, token)).limit(1);
    return result[0];
  }

  async update(id: string, data: Partial<Omit<Event, 'id' | 'createdAt'>>): Promise<Event | undefined> {
    const db = getDb();
    const result = await db
      .update(events)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(events.id, id))
      .returning();
    return result[0];
  }

  async delete(id: string): Promise<void> {
    const db = getDb();
    await db.delete(events).where(eq(events.id, id));
  }

  // ============ QUERIES WITH RELATIONS ============

  async findByIdWithParticipants(id: string) {
    const db = getDb();
    return db.query.events.findFirst({
      where: eq(events.id, id),
      with: {
        participants: {
          with: {
            availabilities: true,
          },
        },
      },
    });
  }

  async findByShareTokenWithParticipants(token: string) {
    const db = getDb();
    return db.query.events.findFirst({
      where: eq(events.shareToken, token),
      with: {
        participants: {
          with: {
            availabilities: true,
          },
        },
      },
    });
  }

  async findByUserWithStats(userId: string) {
    const db = getDb();
    return db.query.events.findMany({
      where: eq(events.createdBy, userId),
      orderBy: desc(events.createdAt),
      with: {
        participants: {
          columns: { id: true },
        },
      },
    });
  }

  async findByIdWithDetails(eventId: string, userId: string) {
    const db = getDb();
    return db.query.events.findFirst({
      where: and(eq(events.id, eventId), eq(events.createdBy, userId)),
      with: {
        participants: {
          orderBy: desc(participants.createdAt),
          with: {
            availabilities: true,
          },
        },
        webhookLogs: {
          orderBy: desc(webhookLogs.createdAt),
          limit: 10,
        },
      },
    });
  }

  // ============ STATS ============

  async countByUser(userId: string): Promise<number> {
    const db = getDb();
    const result = await db
      .select({ count: count() })
      .from(events)
      .where(eq(events.createdBy, userId));
    return result[0]?.count ?? 0;
  }

  async getRecentByUser(userId: string, limit = 5) {
    const db = getDb();
    return db.query.events.findMany({
      where: eq(events.createdBy, userId),
      orderBy: desc(events.createdAt),
      limit,
      with: {
        participants: {
          columns: { id: true, createdAt: true },
          orderBy: desc(participants.createdAt),
        },
      },
    });
  }
}

export const eventRepository = new EventRepository();
